// made by alienGraphs | Structured Express Card JSON schema and runtime normalizer

// ===== THERMOMETER LABELS =====
export const THERMOMETER_SCALE = Object.freeze([
  { level: 1, label: 'Calm & Steady', shortLabel: 'Calm' },
  { level: 2, label: 'Mild Friction', shortLabel: 'Mild' },
  { level: 3, label: 'Rising Load', shortLabel: 'Rising' },
  { level: 4, label: 'Sensory / Emotional Overload', shortLabel: 'Overload' },
  { level: 5, label: 'Near Shutdown / Meltdown', shortLabel: 'Critical' },
]);

export function clampThermometerLevel(value, fallback = 3) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(5, Math.round(num)));
}

export function getThermometerInfo(level) {
  const clamped = clampThermometerLevel(level, 3);
  return THERMOMETER_SCALE[clamped - 1] || THERMOMETER_SCALE[2];
}

// ===== GEMINI STRUCTURED OUTPUT SCHEMA =====
export const EXPRESS_CARD_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'rawThought',
    'summaryHeadline',
    'thermometer',
    'phrasings',
    'doubleEmpathyBridge',
    'rehearsalPrompt',
  ],
  properties: {
    rawThought: {
      type: 'STRING',
      description: 'Concise restatement of the user raw literal thought or sensory state.',
    },
    summaryHeadline: {
      type: 'STRING',
      description: 'One-line validating takeaway (max 14 words).',
    },
    thermometer: {
      type: 'OBJECT',
      required: ['level', 'label', 'regulationTip'],
      properties: {
        level: {
          type: 'INTEGER',
          description: 'Attwood Emotional Thermometer level from 1 (Calm) to 5 (Near Shutdown).',
        },
        label: {
          type: 'STRING',
          description: 'Short label matching the 1-5 intensity level.',
        },
        regulationTip: {
          type: 'STRING',
          description: 'One concrete, sensory-aware Attwood self-regulation or pacing tip.',
        },
      },
    },
    phrasings: {
      type: 'ARRAY',
      description:
        'Exactly 3 authentic phrasings in order: Warm & Collaborative, Direct Boundary, Buy Processing Time.',
      items: {
        type: 'OBJECT',
        required: ['id', 'style', 'phrasing', 'whatItSignals', 'whenToUse'],
        properties: {
          id: {
            type: 'STRING',
            enum: ['warm_collaborative', 'direct_boundary', 'buy_processing_time'],
          },
          style: {
            type: 'STRING',
            description: 'Warm & Collaborative, Direct Boundary, or Buy Processing Time.',
          },
          phrasing: {
            type: 'STRING',
            description: 'Ready-to-say or ready-to-send authentic message.',
          },
          whatItSignals: {
            type: 'STRING',
            description: 'Plain-language explanation of what this phrasing signals to a neurotypical listener.',
          },
          whenToUse: {
            type: 'STRING',
            description: 'Short concrete cue on when this phrasing fits best.',
          },
        },
      },
    },
    doubleEmpathyBridge: {
      type: 'OBJECT',
      required: ['neurodivergentNeed', 'neurotypicalTakeaway', 'bridgeNote'],
      properties: {
        neurodivergentNeed: {
          type: 'STRING',
          description: 'The valid core need being protected (clarity, sensory relief, processing time).',
        },
        neurotypicalTakeaway: {
          type: 'STRING',
          description: 'What a neurotypical listener usually needs to hear so they do not misread directness as hostility.',
        },
        bridgeNote: {
          type: 'STRING',
          description: 'Non-blaming Double Empathy summary connecting both communication styles.',
        },
      },
    },
    rehearsalPrompt: {
      type: 'STRING',
      description: 'Realistic 1-sentence line the other person might say to open a voice rehearsal.',
    },
  },
};

// ===== NORMALIZATION HELPERS =====
const CANONICAL_STYLES = Object.freeze([
  {
    id: 'warm_collaborative',
    style: 'Warm & Collaborative',
    fallbackPhrasing: 'I want to handle this well with you — here is what would help me most right now.',
    fallbackSignals: 'Signals goodwill and teamwork while still naming your concrete need.',
    fallbackWhen: 'Best when you have moderate energy and want to keep rapport warm.',
  },
  {
    id: 'direct_boundary',
    style: 'Direct Boundary',
    fallbackPhrasing: 'I am not able to do this right now, and I want to be upfront so we can plan clearly.',
    fallbackSignals: 'Signals honesty and clear limits without hostility or over-explaining.',
    fallbackWhen: 'Best when you need a firm limit protected immediately.',
  },
  {
    id: 'buy_processing_time',
    style: 'Buy Processing Time',
    fallbackPhrasing: 'I need a short break to process this clearly — I will follow up with you shortly.',
    fallbackSignals: 'Signals thoughtfulness and reliability rather than avoidance.',
    fallbackWhen: 'Best when sensory or cognitive load is high and you need space first.',
  },
]);

function cleanText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

export function normalizeExpressCard(raw, meta = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const rawTherm = data.thermometer && typeof data.thermometer === 'object' ? data.thermometer : {};
  const level = clampThermometerLevel(
    rawTherm.level ?? meta.thermometerLevel,
    clampThermometerLevel(meta.thermometerLevel, 3),
  );
  const scaleInfo = getThermometerInfo(level);

  const rawList = Array.isArray(data.phrasings) ? data.phrasings : [];
  const phrasings = CANONICAL_STYLES.map((slot, idx) => {
    const matched =
      rawList.find((item) => item?.id === slot.id) ||
      rawList.find((item) =>
        String(item?.style || '')
          .toLowerCase()
          .includes(slot.style.split(' ')[0].toLowerCase()),
      ) ||
      rawList[idx] ||
      {};

    return {
      id: slot.id,
      style: slot.style,
      phrasing: cleanText(matched.phrasing, slot.fallbackPhrasing),
      whatItSignals: cleanText(matched.whatItSignals, slot.fallbackSignals),
      whenToUse: cleanText(matched.whenToUse, slot.fallbackWhen),
    };
  });

  const bridge =
    data.doubleEmpathyBridge && typeof data.doubleEmpathyBridge === 'object'
      ? data.doubleEmpathyBridge
      : {};

  return {
    id: meta.id || `express_${Date.now()}`,
    createdAt: meta.createdAt || new Date().toISOString(),
    contextPreset: meta.contextPreset || 'work',
    source: meta.source || 'gemini_helium',
    thinkingLevel: meta.thinkingLevel || 'low',
    latencyMs: Number.isFinite(meta.latencyMs) ? meta.latencyMs : undefined,
    rawThought: cleanText(data.rawThought, meta.fallbackRawThought || ''),
    summaryHeadline: cleanText(
      data.summaryHeadline,
      'Your need is valid — pick the phrasing that fits your energy.',
    ),
    thermometer: {
      level,
      label: cleanText(rawTherm.label, scaleInfo.label),
      regulationTip: cleanText(
        rawTherm.regulationTip,
        level >= 4
          ? 'Keep sentences brief, lower sensory input if possible, and buy processing time first.'
          : 'Exhale slowly before speaking; a single clear sentence protects your energy.',
      ),
    },
    phrasings,
    doubleEmpathyBridge: {
      neurodivergentNeed: cleanText(
        bridge.neurodivergentNeed,
        'Clear expectations and sensory-safe pacing without guesswork.',
      ),
      neurotypicalTakeaway: cleanText(
        bridge.neurotypicalTakeaway,
        'A brief cue of goodwill or a concrete follow-up time reassures the listener that directness is not rejection.',
      ),
      bridgeNote: cleanText(
        bridge.bridgeNote,
        'Direct communication is honest, not rude; adding one small relational cue bridges both styles without forcing masking.',
      ),
    },
    rehearsalPrompt: cleanText(
      data.rehearsalPrompt,
      'Hey, do you have a minute to talk about this right now?',
    ),
  };
}
