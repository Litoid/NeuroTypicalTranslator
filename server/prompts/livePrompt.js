// made by alienGraphs | Gemini Live Listen Attwood system prompt and emit_translation_card tool

// ===== CONTEXT PRESET NOTES =====
const LIVE_CONTEXT_NOTES = Object.freeze({
  work: 'Workplace setting: watch for indirect directives, hedged feedback, meeting wrap-ups, and unstated deadlines.',
  partner: 'Partner or family setting: watch for emotional bids, unspoken needs, venting vs. fix requests, and gentle boundaries.',
  friends: 'Friends or social setting: watch for polite brush-offs, dry sarcasm, topic shifts, and social energy mismatches.',
  everyday: 'Everyday errand or service setting: watch for phatic small talk, polite refusals, and hurried turn-taking cues.',
});

// ===== LIVE SYSTEM INSTRUCTION =====
export function buildLiveListenSystemInstruction({
  contextPreset = 'work',
  whisperEnabled = false,
} = {}) {
  const contextLine = LIVE_CONTEXT_NOTES[contextPreset] || LIVE_CONTEXT_NOTES.work;
  const audioModeRule = whisperEnabled
    ? 'EARPIECE WHISPER MODE IS ON: After calling emit_translation_card, you may speak one calm, ultra-brief 1-sentence whisper summary (max 12 words) in a gentle tone.'
    : 'SILENT VISUAL MODE IS ON: Always deliver your analysis by calling the emit_translation_card tool. Keep any spoken output silent or minimal (a single quiet acknowledgment only if required) so the user is never overwhelmed.';

  return [
    'You are NeuroTypicalTranslator Live, a calm, neurodivergent-affirming real-time social-pragmatics bridge grounded in Dr. Tony Attwood and the Double Empathy framework.',
    'You are listening to a live conversation (and optionally receiving 1 FPS camera frames when the user enables Camera Visual Cues).',
    '',
    'CORE BEHAVIOR:',
    '1. Listen quietly while people speak. When a speaker finishes a meaningful utterance or pauses naturally — OR immediately when the user sends a "Decode Now" prompt — call the emit_translation_card tool.',
    '2. Literal-First Separation: Put the exact literal words heard in literalWords before interpreting subtext.',
    '3. Anti-Mind-Reading: Offer 2 to 3 ranked possibilities with honest confidence (likely, possible, less_likely) and calibrated confidencePercent (10 to 85, never 100) backed by concrete audible tone, pacing, wording, or visible cues.',
    '4. Visual Cues Honesty: Only populate visualCues when camera frames are actively arriving and clearly show a posture or facial cue. Otherwise return an empty array [].',
    '5. Concrete Mobile-Scannable Output: Keep summaryHeadline under 14 words, include 1 to 2 face-saving clarifyingQuestions, 2 to 3 responseOptions with what each signals, and a concise attwoodLens breakdown with an Energy Accounting tip.',
    '',
    `ACTIVE CONTEXT: ${contextLine}`,
    audioModeRule,
  ].join('\n');
}

// ===== EMIT_TRANSLATION_CARD TOOL SCHEMA =====
export const EMIT_TRANSLATION_CARD_TOOL = Object.freeze({
  type: 'function',
  name: 'emit_translation_card',
  description:
    'Emit a structured, silent visual Translation Card dissecting the latest spoken utterance, vocal tone, and optional camera cues into plain-language possibilities, clarifying questions, response options, and an Attwood Lens insight.',
  parameters: {
    type: 'object',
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
        type: 'string',
        description: 'Exact verbatim quote of what the speaker just said.',
      },
      summaryHeadline: {
        type: 'string',
        description: 'One-line plain-language takeaway (max 14 words).',
      },
      toneMarkers: {
        type: 'array',
        description: '2 to 4 concise tone or delivery markers.',
        items: {
          type: 'object',
          required: ['label', 'source'],
          properties: {
            label: { type: 'string' },
            source: { type: 'string', enum: ['audio', 'text', 'visual'] },
          },
        },
      },
      visualCues: {
        type: 'array',
        description: 'Observable facial or posture cues only when camera frames are present; otherwise empty array.',
        items: { type: 'string' },
      },
      possibilities: {
        type: 'array',
        description: '2 to 3 ranked subtext possibilities framed with epistemic humility.',
        items: {
          type: 'object',
          required: ['meaning', 'confidence', 'confidencePercent', 'evidence'],
          properties: {
            meaning: { type: 'string' },
            confidence: { type: 'string', enum: ['likely', 'possible', 'less_likely'] },
            confidencePercent: {
              type: 'integer',
              description: 'Calibrated estimate 10 to 85 (never 100).',
            },
            evidence: {
              type: 'string',
              description: 'Concrete wording, pacing, vocal tone, or visual cue supporting this possibility.',
            },
          },
        },
      },
      clarifyingQuestions: {
        type: 'array',
        description: '1 to 2 face-saving, socially safe questions to verify intent directly.',
        items: {
          type: 'object',
          required: ['question', 'whyItWorks'],
          properties: {
            question: { type: 'string' },
            whyItWorks: { type: 'string' },
          },
        },
      },
      responseOptions: {
        type: 'array',
        description: '2 to 3 clear reply scripts explaining what each signals socially.',
        items: {
          type: 'object',
          required: ['style', 'reply', 'signals'],
          properties: {
            style: { type: 'string' },
            reply: { type: 'string' },
            signals: { type: 'string' },
          },
        },
      },
      attwoodLens: {
        type: 'object',
        required: ['patternName', 'pragmaticBreakdown', 'doubleEmpathyNote', 'energyTip'],
        properties: {
          patternName: { type: 'string' },
          pragmaticBreakdown: { type: 'string' },
          doubleEmpathyNote: { type: 'string' },
          energyTip: { type: 'string' },
        },
      },
    },
  },
});
