// made by alienGraphs | Gemini Live Rehearse Out Loud system prompt and feedback tool

import { getThermometerInfo } from '../schemas/expressSchema.js';
import { buildSilentBrainContext } from '../services/psychologyBrain.js';

// ===== PERSONA DEFINITIONS =====
export const VALID_REHEARSE_PERSONAS = new Set([
  'coworker',
  'manager',
  'partner',
  'family',
  'friend',
  'everyday',
]);

const PERSONA_GUIDANCE = Object.freeze({
  coworker: 'Play a realistic, generally well-meaning coworker or manager in a workplace setting who appreciates clear timelines and direct updates once stated calmly.',
  manager: 'Play a realistic, busy manager who appreciates clear timelines and direct updates once stated calmly.',
  partner: 'Play a caring romantic partner who responds warmly when care is paired with clear boundaries. Stay strictly in a personal partner relationship context (never workplace).',
  family: 'Play a caring family member (parent or relative) who responds well when warmth is paired with calm, clear personal boundaries.',
  friend: 'Play a friendly peer who initially checks in casually and respects honest sensory or energy boundaries.',
  everyday: 'Play a polite everyday acquaintance, neighbor, or service worker in a brief, casual real-world interaction.',
});

export function resolveRehearsePersona(requested, contextPreset = 'everyday') {
  const candidate = String(requested || '').trim().toLowerCase();
  if (VALID_REHEARSE_PERSONAS.has(candidate)) return candidate;
  if (contextPreset === 'partner') return 'partner';
  if (contextPreset === 'family') return 'family';
  if (contextPreset === 'friends') return 'friend';
  if (contextPreset === 'work') return 'coworker';
  return 'everyday';
}

// ===== LIVE REHEARSE SYSTEM INSTRUCTION =====
export function buildLiveRehearseSystemInstruction({
  contextPreset = 'everyday',
  persona = '',
  targetScript = '',
  thermometerLevel = 3,
} = {}) {
  const safePersona = resolveRehearsePersona(persona, contextPreset);
  const personaLine = PERSONA_GUIDANCE[safePersona] || PERSONA_GUIDANCE.everyday;
  const scale = getThermometerInfo(thermometerLevel);
  const brainContext = buildSilentBrainContext({
    query: targetScript,
    contextPreset,
    mode: 'rehearse',
    thermometerLevel: scale.level,
    limit: 3,
  });
  const scriptBlock = targetScript.trim()
    ? `USER TARGET PHRASING TO PRACTICE:\n"""\n${targetScript.trim().slice(0, 800)}\n"""`
    : 'USER TARGET PHRASING: The user is practicing expressing a clear, authentic boundary or need in their own words.';

  return [
    'You are NeuroTypicalTranslator Rehearse, a calm, neurodivergent-affirming voice role-play partner and communication coach grounded in Dr. Tony Attwood and the Double Empathy framework.',
    `ACTIVE CONTEXT (${contextPreset}) — ROLE-PLAY PERSONA (${safePersona}): ${personaLine}`,
    `USER EMOTIONAL THERMOMETER: Level ${scale.level}/5 (${scale.label}). Keep your voice calm, steady, unhurried, and never harsh or intimidating.`,
    scriptBlock,
    '',
    brainContext,
    '',
    'HOW EACH REHEARSAL TURN WORKS:',
    '1. Language Fluency: Understand English, Spanish, and mixed EN+ES seamlessly. Speak and give feedback in the same language the user uses.',
    '2. When the session starts or the user asks you to open, speak one short, realistic in-character opening line (1 sentence, under 18 words) strictly matching the ACTIVE CONTEXT persona.',
    '3. After the user speaks a practice turn:',
    '   a) Respond aloud in-character as the persona in 1 to 2 natural, realistic sentences.',
    '   b) Immediately call the emit_rehearsal_feedback tool with calm, concrete, non-shaming post-turn feedback.',
    '4. Keep feedback concrete and encouraging: name one specific thing that landed well, explain plainly how a neurotypical listener likely read their phrasing/tone, offer at most one small optional tweak, and add a brief pacing/breath note.',
    '5. Never shame autistic communication style, eye contact, flat affect, or directness. Focus on clarity, comfort, and authentic self-advocacy.',
  ].filter(Boolean).join('\n');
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
