// made by alienGraphs | POST /api/express Gemini Helium authentic phrasing translator

import {
  MODELS,
  resolveApiKey,
  resolveContextPreset,
  resolveThinkingLevel,
} from '../config/models.js';
import { EXPRESS_DEMOS } from '../data/expressDemos.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';
import {
  buildAttwoodExpressSystemInstruction,
  buildExpressUserPrompt,
} from '../prompts/expressPrompt.js';
import {
  EXPRESS_CARD_RESPONSE_SCHEMA,
  clampThermometerLevel,
  normalizeExpressCard,
} from '../schemas/expressSchema.js';
import { generateStructuredHelium } from '../services/geminiRest.js';

// ===== HELPERS =====
const MAX_THOUGHT_CHARS = 4000;

function parseJsonSafely(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('Model returned an empty response.');
  }
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

// ===== ROUTE HANDLER =====
export async function handleExpressRequest(req, res, options = {}) {
  const startedAt = Date.now();
  try {
    const body = await readJsonBody(req, 128 * 1024);
    const rawThought = typeof body.rawThought === 'string' ? body.rawThought.trim() : '';
    const contextNote = typeof body.contextNote === 'string' ? body.contextNote.trim() : '';
    const demoId = typeof body.demoId === 'string' ? body.demoId.trim() : '';
    const contextPreset = resolveContextPreset(body.contextPreset);
    const thinkingLevel = resolveThinkingLevel(body.thinkingLevel);
    const thermometerLevel = clampThermometerLevel(body.thermometerLevel, 3);

    if (!rawThought) {
      return sendJson(res, 400, {
        error: 'Please enter your raw thought, boundary, or sensory state to translate.',
      });
    }

    if (rawThought.length > MAX_THOUGHT_CHARS) {
      return sendJson(res, 400, {
        error: `Please keep your thought under ${MAX_THOUGHT_CHARS} characters for fast phrasings.`,
      });
    }

    const { key: apiKey } = resolveApiKey(req);

    if (!apiKey && demoId) {
      const demo = EXPRESS_DEMOS.find((item) => item.id === demoId);
      if (demo) {
        const previewCard = normalizeExpressCard(demo.sampleCard, {
          contextPreset: demo.contextPreset,
          thermometerLevel,
          source: 'sample_preview',
          thinkingLevel,
          latencyMs: Date.now() - startedAt,
          fallbackRawThought: demo.rawThought,
        });
        return sendJson(res, 200, {
          card: previewCard,
          meta: {
            mode: 'sample_preview',
            model: MODELS.EXPRESS,
            thinkingLevel,
            message:
              'Showing curated preview phrasings because no API key is active yet. Add a key in Settings or server env for live custom phrasings.',
          },
        });
      }
    }

    if (!apiKey) {
      return sendJson(res, 503, {
        code: 'API_KEY_REQUIRED',
        error:
          'No API key configured yet. Add your Gemini API key in Settings (session-only) or set GEMINI_API_KEY on the server to translate custom thoughts.',
      });
    }

    const result = await generateStructuredHelium({
      apiKey,
      systemInstruction: buildAttwoodExpressSystemInstruction({
        contextPreset,
        thermometerLevel,
        query: `${rawThought} ${contextNote}`.trim(),
      }),
      parts: [
        {
          text: buildExpressUserPrompt({
            rawThought,
            contextNote,
            thermometerLevel,
          }),
        },
      ],
      responseSchema: EXPRESS_CARD_RESPONSE_SCHEMA,
      thinkingLevel,
      fetchImpl: options.fetchImpl || fetch,
    });

    const parsed = parseJsonSafely(result.text);
    const card = normalizeExpressCard(parsed, {
      contextPreset,
      thermometerLevel,
      source: 'gemini_helium',
      thinkingLevel,
      latencyMs: Date.now() - startedAt,
      fallbackRawThought: rawThought,
    });

    return sendJson(res, 200, {
      card,
      meta: {
        mode: 'live_api',
        model: MODELS.EXPRESS,
        thinkingLevel,
        latencyMs: card.latencyMs,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected express error.';
    const explicitStatus = Number(err?.status);
    const status =
      explicitStatus === 400 ||
      explicitStatus === 413 ||
      explicitStatus === 429 ||
      explicitStatus === 503
        ? explicitStatus
        : explicitStatus === 401 ||
            explicitStatus === 403 ||
            /API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)
          ? 401
          : 500;

    return sendJson(res, status, {
      error:
        status === 401
          ? 'API key was rejected. Check your key in Settings and try again.'
          : `Could not generate phrasings right now: ${message}`,
    });
  }
}
