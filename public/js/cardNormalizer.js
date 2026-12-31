// made by alienGraphs | Client-side Translation Card normalizer for Gemini Live tool calls

// ===== CONSTANTS =====
const VALID_CONFIDENCE = new Set(['likely', 'possible', 'less_likely']);
const VALID_SOURCES = new Set(['audio', 'text', 'visual']);

// ===== HELPERS =====
function cleanText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function clampPercent(value, confidence) {
  const num = Number(value);
  if (Number.isFinite(num)) {
    return Math.max(10, Math.min(85, Math.round(num)));
  }
  if (confidence === 'likely') return 65;
  if (confidence === 'less_likely') return 20;
  return 40;
}

// ===== NORMALIZER =====
export function normalizeLiveCard(raw, meta = {}) {
  const data = raw && typeof raw === 'object' ? raw : {};

  const toneMarkers = Array.isArray(data.toneMarkers)
    ? data.toneMarkers.slice(0, 5).map((m) => ({
        label: cleanText(m?.label, 'Spoken cue'),
        source: VALID_SOURCES.has(m?.source) ? m.source : 'audio',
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
          meaning: cleanText(item?.meaning, 'Intent is ambiguous and worth verifying.'),
          confidence,
          confidencePercent: clampPercent(item?.confidencePercent, confidence),
          evidence: cleanText(item?.evidence, 'Based on spoken wording and delivery.'),
        };
      })
    : [];

  const clarifyingQuestions = Array.isArray(data.clarifyingQuestions)
    ? data.clarifyingQuestions.slice(0, 3).map((item) => ({
        question: cleanText(
          item?.question,
          'Just to be sure I got that right, what would be most helpful next?',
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
        reply: cleanText(item?.reply, 'Thanks — let me confirm the timing so we are aligned.'),
        signals: cleanText(item?.signals, 'Signals clarity and cooperative follow-through.'),
      }))
    : [];

  const lens =
    data.attwoodLens && typeof data.attwoodLens === 'object' ? data.attwoodLens : {};

  return {
    id: meta.id || `live_card_${Date.now()}`,
    createdAt: meta.createdAt || new Date().toISOString(),
    contextPreset: meta.contextPreset || 'work',
    source: meta.source || 'gemini_live',
    thinkingLevel: meta.thinkingLevel || 'low',
    literalWords: cleanText(data.literalWords, meta.fallbackLiteral || '(Live utterance)'),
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
              question: 'Just so I prioritize right, what timeline works best for you?',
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
