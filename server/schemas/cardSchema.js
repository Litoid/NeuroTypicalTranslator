// made by alienGraphs | Structured Translation Card JSON schema and runtime normalizer

// ===== GEMINI STRUCTURED OUTPUT SCHEMA =====
export const TRANSLATION_CARD_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'literalWords',
    'summaryHeadline',
    'toneMarkers',
    'visualCues',
    'possibilities',
    'clarifyingQuestions',
    'responseOptions',
    'attwoodLens',
  ],
  properties: {
    literalWords: {
      type: 'STRING',
      description: 'Exact verbatim quote or transcript of what was said.',
    },
    summaryHeadline: {
      type: 'STRING',
      description: 'One-line plain-language takeaway (max 14 words).',
    },
    toneMarkers: {
      type: 'ARRAY',
      description: '2 to 4 concise tone or delivery markers (rushed, hedged, polite brush-off, warm, sarcastic?).',
      items: {
        type: 'OBJECT',
        required: ['label', 'source'],
        properties: {
          label: { type: 'STRING' },
          source: { type: 'STRING', enum: ['audio', 'text', 'visual'] },
        },
      },
    },
    visualCues: {
      type: 'ARRAY',
      description: 'Observable facial/posture cues only when video or image shows a person; otherwise empty array.',
      items: { type: 'STRING' },
    },
    possibilities: {
      type: 'ARRAY',
      description: '2 to 3 ranked possible subtext meanings framed with epistemic humility.',
      items: {
        type: 'OBJECT',
        required: ['meaning', 'confidence', 'confidencePercent', 'evidence'],
        properties: {
          meaning: { type: 'STRING' },
          confidence: {
            type: 'STRING',
            enum: ['likely', 'possible', 'less_likely'],
          },
          confidencePercent: {
            type: 'INTEGER',
            description: 'Calibrated estimate 10 to 85 (never 100, never guaranteed mind-reading).',
          },
          evidence: {
            type: 'STRING',
            description: 'Concrete wording, pacing, or visual cue supporting this possibility.',
          },
        },
      },
    },
    clarifyingQuestions: {
      type: 'ARRAY',
      description: '1 to 2 face-saving, socially safe questions to verify intent directly.',
      items: {
        type: 'OBJECT',
        required: ['question', 'whyItWorks'],
        properties: {
          question: { type: 'STRING' },
          whyItWorks: { type: 'STRING' },
        },
      },
    },
    responseOptions: {
      type: 'ARRAY',
      description: '2 to 3 clear reply scripts with what each signals socially.',
      items: {
        type: 'OBJECT',
        required: ['style', 'reply', 'signals'],
        properties: {
          style: {
            type: 'STRING',
            description: 'Short label like Warm & Collaborative, Direct & Clear, or Buy Time.',
          },
          reply: { type: 'STRING' },
          signals: {
            type: 'STRING',
            description: 'Plain-language summary of what this reply signals to the other person.',
          },
        },
      },
    },
    attwoodLens: {
      type: 'OBJECT',
      required: ['patternName', 'pragmaticBreakdown', 'doubleEmpathyNote', 'energyTip'],
      properties: {
        patternName: {
          type: 'STRING',
          description: 'Pragmatic pattern name (e.g., Implicit Directive, Emotional Bid, Polite Refusal).',
        },
        pragmaticBreakdown: {
          type: 'STRING',
          description: 'Why neurotypical speakers often phrase this indirectly.',
        },
        doubleEmpathyNote: {
          type: 'STRING',
          description: 'Non-blaming perspective acknowledging both communication styles.',
        },
        energyTip: {
          type: 'STRING',
          description: 'Short Attwood-style Energy Accounting / regulation tip.',
        },
      },
    },
  },
};

// ===== NORMALIZATION HELPERS =====
const VALID_CONFIDENCE = new Set(['likely', 'possible', 'less_likely']);
const VALID_SOURCES = new Set(['audio', 'text', 'visual']);

function clampPercent(value, confidence) {
  const num = Number(value);
  if (Number.isFinite(num)) {
    return Math.max(10, Math.min(85, Math.round(num)));
  }
  if (confidence === 'likely') return 65;
  if (confidence === 'less_likely') return 20;
  return 40;
}

function cleanText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

export function normalizeTranslationCard(raw, meta = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};

  const toneMarkers = Array.isArray(data.toneMarkers)
    ? data.toneMarkers.slice(0, 5).map((m) => ({
        label: cleanText(m?.label, 'Neutral cue'),
        source: VALID_SOURCES.has(m?.source) ? m.source : 'text',
      }))
    : [];

  const visualCues = Array.isArray(data.visualCues)
    ? data.visualCues
        .map((item) => cleanText(item))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  const possibilities = Array.isArray(data.possibilities)
    ? data.possibilities.slice(0, 3).map((item) => {
        const confidence = VALID_CONFIDENCE.has(item?.confidence)
          ? item.confidence
          : 'possible';
        return {
          meaning: cleanText(item?.meaning, 'Intent is ambiguous and worth clarifying.'),
          confidence,
          confidencePercent: clampPercent(item?.confidencePercent, confidence),
          evidence: cleanText(item?.evidence, 'Based on the wording and phrasing.'),
        };
      })
    : [];

  const clarifyingQuestions = Array.isArray(data.clarifyingQuestions)
    ? data.clarifyingQuestions.slice(0, 3).map((item) => ({
        question: cleanText(
          item?.question,
          'Just to make sure I understood clearly, what outcome would be most helpful here?',
        ),
        whyItWorks: cleanText(
          item?.whyItWorks,
          'Checks intent directly without putting the speaker on the defensive.',
        ),
      }))
    : [];

  const responseOptions = Array.isArray(data.responseOptions)
    ? data.responseOptions.slice(0, 3).map((item) => ({
        style: cleanText(item?.style, 'Direct & Clear'),
        reply: cleanText(item?.reply, 'Thanks for letting me know — let me confirm the next step.'),
        signals: cleanText(item?.signals, 'Signals clarity and cooperative intent.'),
      }))
    : [];

  const lens = data.attwoodLens && typeof data.attwoodLens === 'object' ? data.attwoodLens : {};

  return {
    id: meta.id || `card_${Date.now()}`,
    createdAt: meta.createdAt || new Date().toISOString(),
    contextPreset: meta.contextPreset || 'work',
    source: meta.source || 'gemini_helium',
    thinkingLevel: meta.thinkingLevel || 'low',
    latencyMs: Number.isFinite(meta.latencyMs) ? meta.latencyMs : undefined,
    literalWords: cleanText(data.literalWords, meta.fallbackLiteral || ''),
    summaryHeadline: cleanText(
      data.summaryHeadline,
      'Possible indirect intent — safe to clarify directly.',
    ),
    toneMarkers,
    visualCues,
    possibilities:
      possibilities.length > 0
        ? possibilities
        : [
            {
              meaning: 'The statement may carry a polite or indirect expectation.',
              confidence: 'possible',
              confidencePercent: 50,
              evidence: 'Short or hedged phrasing often leaves urgency unstated.',
            },
          ],
    clarifyingQuestions:
      clarifyingQuestions.length > 0
        ? clarifyingQuestions
        : [
            {
              question: 'Just so I prioritize right, what timeline or next step works best for you?',
              whyItWorks: 'Turns an implicit expectation into a concrete shared plan.',
            },
          ],
    responseOptions:
      responseOptions.length > 0
        ? responseOptions
        : [
            {
              style: 'Direct & Clear',
              reply: 'Got it — could you confirm when you need this so I can plan accurately?',
              signals: 'Signals reliability and careful prioritization.',
            },
          ],
    attwoodLens: {
      patternName: cleanText(lens.patternName, 'Pragmatic Subtext'),
      pragmaticBreakdown: cleanText(
        lens.pragmaticBreakdown,
        'Neurotypical speakers often soften directives or feelings to avoid sounding blunt.',
      ),
      doubleEmpathyNote: cleanText(
        lens.doubleEmpathyNote,
        'Taking words literally is clear and honest; asking for explicit detail bridges both styles.',
      ),
      energyTip: cleanText(
        lens.energyTip,
        'You do not have to guess silently — one brief clarifying question saves social energy.',
      ),
    },
  };
}
