// made by alienGraphs | Gemini model constants, thinking-level rules, and key resolver

// ===== MODEL CONSTANTS =====
export const MODELS = Object.freeze({
  DECODE: 'gemini-helium',
  EXPRESS: 'gemini-helium',
  LIVE: 'gemini-live-1',
  TTS: 'gemini-2.5-flash-preview-tts',
});

export const VALID_THINKING_LEVELS = new Set(['low', 'medium']);

export const VALID_CONTEXTS = new Set([
  'everyday',
  'partner',
  'family',
  'friends',
  'work',
]);

// ===== RESOLVERS =====
export function resolveThinkingLevel(requested) {
  const candidate = String(
    requested || process.env.DEFAULT_THINKING_LEVEL || 'low',
  )
    .trim()
    .toLowerCase();

  return VALID_THINKING_LEVELS.has(candidate) ? candidate : 'low';
}

export function resolveContextPreset(requested) {
  const candidate = String(requested || 'work')
    .trim()
    .toLowerCase();
  return VALID_CONTEXTS.has(candidate) ? candidate : 'work';
}

export function resolveApiKey(req) {
  const headerKey = req?.headers?.['x-gemini-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim().length > 10) {
    return { key: headerKey.trim(), source: 'byok' };
  }
  const envKey = process.env.GEMINI_API_KEY;
  if (typeof envKey === 'string' && envKey.trim().length > 10) {
    return { key: envKey.trim(), source: 'server' };
  }
  return { key: null, source: 'none' };
}
