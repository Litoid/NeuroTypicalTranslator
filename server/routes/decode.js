// made by alienGraphs | POST /api/decode multimodal Gemini Helium translation handler

import {
  MODELS,
  resolveApiKey,
  resolveContextPreset,
  resolveThinkingLevel,
} from '../config/models.js';
import {
  buildAttwoodDecodeSystemInstruction,
  buildDecodeUserPrompt,
} from '../prompts/attwoodPrompt.js';
import {
  TRANSLATION_CARD_RESPONSE_SCHEMA,
  normalizeTranslationCard,
} from '../schemas/cardSchema.js';
import { DEMO_SCENARIOS } from '../data/demoScenarios.js';
import { generateStructuredHelium } from '../services/geminiRest.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';

// ===== MEDIA VALIDATION =====
const ALLOWED_MEDIA_PREFIXES = ['audio/', 'video/', 'image/'];
const MAX_MEDIA_BASE64_BYTES = 14 * 1024 * 1024;

function classifyMediaKind(mimeType) {
  if (typeof mimeType !== 'string') return null;
  const clean = mimeType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MEDIA_PREFIXES.some((p) => clean.startsWith(p))) return null;
  if (clean.startsWith('audio/')) return 'audio';
  if (clean.startsWith('video/')) return 'video';
  return 'image';
}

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
export async function handleDecodeRequest(req, res, options = {}) {
  const startedAt = Date.now();
  try {
    const body = await readJsonBody(req);
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const userNote = typeof body.userNote === 'string' ? body.userNote.trim() : '';
    const demoId = typeof body.demoId === 'string' ? body.demoId.trim() : '';
    const contextPreset = resolveContextPreset(body.contextPreset);
    const thinkingLevel = resolveThinkingLevel(body.thinkingLevel);

    const media = body.media && typeof body.media === 'object' ? body.media : null;
    const hasMedia = Boolean(media && media.data && media.mimeType);
    const mediaKind = hasMedia ? classifyMediaKind(media.mimeType) : null;

    if (hasMedia && !mediaKind) {
      return sendJson(res, 400, {
        error: 'Unsupported media type. Please upload audio, video, or an image screenshot.',
      });
    }

    if (hasMedia && String(media.data).length > MAX_MEDIA_BASE64_BYTES) {
      return sendJson(res, 413, {
        error: 'Clip is too large. Please keep clips under 10 MB for fast decoding.',
      });
    }

    if (!text && !hasMedia) {
      return sendJson(res, 400, {
        error: 'Please paste a message, record a voice note, or upload a clip to decode.',
      });
    }

    const { key: apiKey } = resolveApiKey(req);

    if (!apiKey && demoId) {
      const demo = DEMO_SCENARIOS.find((item) => item.id === demoId);
      if (demo) {
        const previewCard = normalizeTranslationCard(demo.sampleCard, {
          contextPreset: demo.contextPreset,
          source: 'sample_preview',
          thinkingLevel,
          latencyMs: Date.now() - startedAt,
          fallbackLiteral: demo.quote,
        });
        return sendJson(res, 200, {
          card: previewCard,
          meta: {
            mode: 'sample_preview',
            model: MODELS.DECODE,
            thinkingLevel,
            message:
              'Showing curated preview card because no API key is active yet. Add a key in Settings or server env for live decoding.',
          },
        });
      }
    }

    if (!apiKey) {
      return sendJson(res, 503, {
        code: 'API_KEY_REQUIRED',
        error:
          'No API key configured yet. Add your key in Settings (session-only) or set GEMINI_API_KEY on the server to decode custom clips and messages.',
      });
    }

    const parts = [];
    if (hasMedia) {
      parts.push({
        inlineData: {
          mimeType: String(media.mimeType).split(';')[0].trim(),
          data: String(media.data),
        },
      });
    }
    parts.push({
      text: buildDecodeUserPrompt({ text, userNote, hasMedia, mediaKind }),
    });

    const result = await generateStructuredHelium({
      apiKey,
      systemInstruction: buildAttwoodDecodeSystemInstruction(contextPreset, {
        query: `${text} ${userNote}`.trim(),
      }),
      parts,
      responseSchema: TRANSLATION_CARD_RESPONSE_SCHEMA,
      thinkingLevel,
      fetchImpl: options.fetchImpl || fetch,
    });

    const parsed = parseJsonSafely(result.text);
    const card = normalizeTranslationCard(parsed, {
      contextPreset,
      source: 'gemini_helium',
      thinkingLevel,
      latencyMs: Date.now() - startedAt,
      fallbackLiteral: text,
    });

    return sendJson(res, 200, {
      card,
      meta: {
        mode: 'live_api',
        model: MODELS.DECODE,
        thinkingLevel,
        latencyMs: card.latencyMs,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected decode error.';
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
          : `Could not decode right now: ${message}`,
    });
  }
}
