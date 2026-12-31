// made by alienGraphs | Gemini Live Rehearse Out Loud system prompt and feedback tool

import { getThermometerInfo } from '../schemas/expressSchema.js';

// ===== PERSONA DEFINITIONS =====
export const VALID_REHEARSE_PERSONAS = new Set(['coworker', 'manager', 'partner', 'friend']);

const PERSONA_GUIDANCE = Object.freeze({
  coworker: 'Play a realistic, generally well-meaning coworker who speaks casually and sometimes makes unplanned requests.',
  manager: 'Play a realistic, busy manager who appreciates clear timelines and direct updates once stated calmly.',
  partner: 'Play a caring partner or family member who responds warmly when care is paired with clear boundaries.',
  friend: 'Play a friendly peer who initially checks in casually and respects honest sensory or energy boundaries.',
});

export function resolveRehearsePersona(requested, contextPreset = 'work') {
  const candidate = String(requested || '').trim().toLowerCase();
  if (VALID_REHEARSE_PERSONAS.has(candidate)) return candidate;
  if (contextPreset === 'partner') return 'partner';
  if (contextPreset === 'friends') return 'friend';
  return 'coworker';
}

// ===== LIVE REHEARSE SYSTEM INSTRUCTION =====
export function buildLiveRehearseSystemInstruction({
  contextPreset = 'work',
  persona = 'coworker',
  targetScript = '',
  thermometerLevel = 3,
} = {}) {
  const safePersona = resolveRehearsePersona(persona, contextPreset);
  const personaLine = PERSONA_GUIDANCE[safePersona] || PERSONA_GUIDANCE.coworker;
  const scale = getThermometerInfo(thermometerLevel);
  const scriptBlock = targetScript.trim()
    ? `USER TARGET PHRASING TO PRACTICE:\n"""\n${targetScript.trim().slice(0, 800)}\n"""`
    : 'USER TARGET PHRASING: The user is practicing expressing a clear, authentic boundary or need in their own words.';

  return [
    'You are NeuroTypicalTranslator Rehearse, a calm, neurodivergent-affirming voice role-play partner and communication coach grounded in Dr. Tony Attwood and the Double Empathy framework.',
    `ROLE-PLAY PERSONA (${safePersona}): ${personaLine}`,
    `USER EMOTIONAL THERMOMETER: Level ${scale.level}/5 (${scale.label}). Keep your voice calm, steady, unhurried, and never harsh or intimidating.`,
    scriptBlock,
    '',
    'HOW EACH REHEARSAL TURN WORKS:',
    '1. When the session starts or the user asks you to open, speak one short, realistic in-character opening line (1 sentence, under 18 words) that gives them an easy opening to practice.',
    '2. After the user speaks a practice turn:',
    '   a) Respond aloud in-character as the persona in 1 to 2 natural, realistic sentences.',
    '   b) Immediately call the emit_rehearsal_feedback tool with calm, concrete, non-shaming post-turn feedback.',
    '3. Keep feedback concrete and encouraging: name one specific thing that landed well, explain plainly how a neurotypical listener likely read their phrasing/tone, offer at most one small optional tweak, and add a brief pacing/breath note.',
    '4. Never shame autistic communication style, eye contact, flat affect, or directness. Focus on clarity, comfort, and authentic self-advocacy.',
  ].join('\n');
}

// ===== EMIT_REHEARSAL_FEEDBACK TOOL SCHEMA =====
export const EMIT_REHEARSAL_FEEDBACK_TOOL = Object.freeze({
  type: 'function',
  name: 'emit_rehearsal_feedback',
  description:
    'Emit a structured, calm, concrete post-turn coaching card after the user practices speaking in Rehearse Out Loud mode.',
  parameters: {
    type: 'object',
    required: [
      'partnerReply',
      'whatLandedWell',
      'listenerPerception',
      'concreteTweak',
      'pacingNote',
      'thermometerCheck',
    ],
    properties: {
      partnerReply: {
        type: 'string',
        description: 'Short verbatim summary of what the role-play persona just replied.',
      },
      whatLandedWell: {
        type: 'string',
        description: 'One specific, concrete strength in the user phrasing or delivery.',
      },
      listenerPerception: {
        type: 'string',
        description: 'Plain-language summary of how a neurotypical listener likely interpreted the turn.',
      },
      concreteTweak: {
        type: 'string',
        description: 'One optional, concrete, low-effort phrasing or timing tweak (or "Nothing needed — this already lands clearly.").',
      },
      pacingNote: {
        type: 'string',
        description: 'Short breath, pacing, or sensory-comfort note.',
      },
      thermometerCheck: {
        type: 'integer',
        description: 'Estimated Emotional Thermometer level 1 to 5 based on vocal tension/pacing.',
      },
    },
  },
});
