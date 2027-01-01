// made by alienGraphs | POST /api/scenarios/generate route returning 3 fresh AI social-cue training scenarios

import {
  resolveApiKey,
  resolveContextPreset,
  resolveThinkingLevel,
} from '../config/models.js';
import { DEMO_SCENARIOS } from '../data/demoScenarios.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';
import { generateStructuredHelium } from '../services/geminiRest.js';

// ===== SCHEMA =====
const SCENARIO_LIST_SCHEMA = Object.freeze({
  type: 'OBJECT',
  required: ['scenarios'],
  properties: {
    scenarios: {
      type: 'ARRAY',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'OBJECT',
        required: [
          'title',
          'subtitle',
          'speakerRole',
          'quote',
          'deliveryNote',
          'sceneNarrative',
          'voiceName',
        ],
        properties: {
          title: { type: 'STRING' },
          subtitle: { type: 'STRING' },
          speakerRole: { type: 'STRING' },
          quote: { type: 'STRING' },
          deliveryNote: { type: 'STRING' },
          sceneNarrative: { type: 'STRING' },
          voiceName: {
            type: 'STRING',
            enum: ['Kore', 'Puck', 'Charon', 'Fenrir', 'Aoede', 'Zephyr'],
          },
        },
      },
    },
  },
});

const SYSTEM_PROMPT = [
  'You generate realistic, everyday social-communication practice scenarios for neurodivergent adults learning to spot neurotypical subtext.',
  'Return EXACTLY 3 distinct scenarios tailored to the requested life context.',
  'Each scenario must have:',
  '- title: concise 3-5 word label (e.g., "Softened Meeting Pushback").',
  '- subtitle: context + subtle pattern (e.g., "Work · Polite deflection").',
  '- speakerRole: who is talking and quick setting.',
  '- quote: natural 1-2 sentence spoken line someone actually says aloud.',
  '- deliveryNote: realistic emotional tone & vocal pacing for a voice actor (e.g., "warm smile on the surface, slightly clipped ending, hurried exhale").',
  '- sceneNarrative: a natural first-person description of what happened as if the user is recalling the moment (e.g., "Today after standup my teammate glanced at their phone and said: \'That\'s super thorough, maybe we can revisit the edge cases next sprint?\'").',
  '- voiceName: pick a varied voice from Kore, Puck, Charon, Fenrir, Aoede, Zephyr.',
  'Make each batch fresh, varied, and genuinely useful for daily social-cue learning.',
].join('\n');

// ===== FALLBACK PICKER =====
function pickThreeFallback(contextPreset) {
  const matching = DEMO_SCENARIOS.filter((d) => d.contextPreset === contextPreset);
  const others = DEMO_SCENARIOS.filter((d) => d.contextPreset !== contextPreset);
  return [...matching, ...others].slice(0, 3).map(({ sampleCard: _s, ...d }) => ({
    ...d,
    sceneNarrative: `${d.speakerRole} said: "${d.quote}" (${d.deliveryNote})`,
    voiceName: d.contextPreset === 'work' ? 'Charon' : d.contextPreset === 'partner' ? 'Aoede' : 'Puck',
  }));
}

// ===== ROUTE HANDLER =====
export async function handleGenerateScenariosRequest(req, res, options = {}) {
  let body = {};
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }

  const contextPreset = resolveContextPreset(body.contextPreset);
  const thinkingLevel = resolveThinkingLevel(body.thinkingLevel);
  const { key: apiKey } = resolveApiKey(req);

  if (!apiKey) {
    return sendJson(res, 200, {
      scenarios: pickThreeFallback(contextPreset),
      meta: {
        source: 'curated_fallback',
        message: 'Showing 3 curated practice scenarios. Add a Gemini API key to generate fresh daily AI situations.',
      },
    });
  }

  try {
    const generateFn = options.generateStructured || generateStructuredHelium;
    const salt = Date.now().toString(36);
    const { text } = await generateFn({
      apiKey,
      systemInstruction: SYSTEM_PROMPT,
      parts: [
        {
          text: `Generate 3 fresh, varied social-cue training scenarios for the "${contextPreset}" context. Variety seed: ${salt}.`,
        },
      ],
      responseSchema: SCENARIO_LIST_SCHEMA,
      thinkingLevel,
      fetchImpl: options.fetchImpl,
    });

    const parsed = JSON.parse(text);
    const rawList = Array.isArray(parsed?.scenarios) ? parsed.scenarios.slice(0, 3) : [];
    if (rawList.length < 3) {
      throw new Error('Model returned fewer than 3 scenarios.');
    }

    const scenarios = rawList.map((item, idx) => ({
      id: `ai-${contextPreset}-${salt}-${idx}`,
      title: String(item.title || 'Practice Moment').trim(),
      subtitle: String(item.subtitle || contextPreset).trim(),
      contextPreset,
      speakerRole: String(item.speakerRole || 'Speaker').trim(),
      quote: String(item.quote || '').trim(),
      deliveryNote: String(item.deliveryNote || 'Natural conversational tone').trim(),
      sceneNarrative: String(item.sceneNarrative || item.quote || '').trim(),
      voiceName: String(item.voiceName || 'Kore').trim(),
      generated: true,
    }));

    return sendJson(res, 200, {
      scenarios,
      meta: { source: 'gemini_helium' },
    });
  } catch (err) {
    return sendJson(res, 200, {
      scenarios: pickThreeFallback(contextPreset),
      meta: {
        source: 'curated_fallback',
        message: `Could not generate new scenarios right now (${err?.message || 'error'}). Showing curated set.`,
      },
    });
  }
}
