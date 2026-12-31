// made by alienGraphs | Native Gemini Live Interactions REST client (create interaction + ephemeral token)

import { MODELS } from '../config/models.js';
import {
  EMIT_TRANSLATION_CARD_TOOL,
  buildLiveListenSystemInstruction,
} from '../prompts/livePrompt.js';
import {
  EMIT_REHEARSAL_FEEDBACK_TOOL,
  buildLiveRehearseSystemInstruction,
  resolveRehearsePersona,
} from '../prompts/rehearsePrompt.js';

// ===== CONSTANTS =====
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 30_000;
const DEFAULT_TOKEN_TTL_MS = 30 * 60 * 1000;
const DEFAULT_VOICE = 'Fola';
const DEFAULT_LANGUAGE = 'en-US';

// ===== INTERNAL FETCH HELPER =====
async function postGeminiJson({ url, apiKey, body, fetchImpl = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiMsg =
        data?.error?.message || `Gemini Live API returned HTTP ${res.status}.`;
      const err = new Error(apiMsg);
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// ===== LIVE INTERACTION CREATION =====
export async function createLiveInteraction({
  apiKey,
  mode = 'listen',
  contextPreset = 'work',
  thinkingLevel = 'low',
  whisperEnabled = false,
  persona = '',
  targetScript = '',
  thermometerLevel = 3,
  fetchImpl = fetch,
}) {
  const isRehearse = mode === 'rehearse';
  const systemInstruction = isRehearse
    ? buildLiveRehearseSystemInstruction({
        contextPreset,
        persona: resolveRehearsePersona(persona, contextPreset),
        targetScript,
        thermometerLevel,
      })
    : buildLiveListenSystemInstruction({
        contextPreset,
        whisperEnabled,
      });

  const body = {
    model: MODELS.LIVE,
    store: false,
    system_instruction: systemInstruction,
    tools: [isRehearse ? EMIT_REHEARSAL_FEEDBACK_TOOL : EMIT_TRANSLATION_CARD_TOOL],
    generation_config: {
      thinking_level: thinkingLevel === 'medium' ? 'medium' : 'low',
      speech_config: [
        {
          voice: DEFAULT_VOICE,
          language: DEFAULT_LANGUAGE,
        },
      ],
    },
  };

  const data = await postGeminiJson({
    url: `${GEMINI_API_BASE}/interactions`,
    apiKey,
    body,
    fetchImpl,
  });

  const interactionId = typeof data?.id === 'string' ? data.id.trim() : '';
  if (!interactionId) {
    throw new Error('Gemini Live API did not return an interaction id.');
  }
  return { interactionId };
}

// ===== EPHEMERAL AUTH TOKEN MINTING =====
export async function mintInteractionAuthToken({
  apiKey,
  interactionId,
  ttlMs = DEFAULT_TOKEN_TTL_MS,
  fetchImpl = fetch,
}) {
  const clampedTtl = Math.max(60_000, Math.min(20 * 60 * 60 * 1000, Number(ttlMs) || DEFAULT_TOKEN_TTL_MS));
  const expireTime = new Date(Date.now() + clampedTtl).toISOString();

  const data = await postGeminiJson({
    url: `${GEMINI_API_BASE}/interactions/${encodeURIComponent(interactionId)}/auth_tokens`,
    apiKey,
    body: { expire_time: expireTime },
    fetchImpl,
  });

  const authToken = typeof data?.auth_token === 'string' ? data.auth_token.trim() : '';
  if (!authToken) {
    throw new Error('Gemini Live API did not return an ephemeral auth_token.');
  }

  return {
    authToken,
    expiresAt: data?.expires_at || expireTime,
  };
}

// ===== FULL LIVE SESSION PROVISIONING =====
export async function provisionLiveSession({
  apiKey,
  mode = 'listen',
  contextPreset = 'work',
  thinkingLevel = 'low',
  whisperEnabled = false,
  persona = '',
  targetScript = '',
  thermometerLevel = 3,
  refreshInteractionId = '',
  fetchImpl = fetch,
}) {
  const existingId = String(refreshInteractionId || '').trim();
  const safeMode = mode === 'rehearse' ? 'rehearse' : 'listen';
  const safePersona = resolveRehearsePersona(persona, contextPreset);
  const interactionId = existingId
    ? existingId
    : (
        await createLiveInteraction({
          apiKey,
          mode: safeMode,
          contextPreset,
          thinkingLevel,
          whisperEnabled,
          persona: safePersona,
          targetScript,
          thermometerLevel,
          fetchImpl,
        })
      ).interactionId;

  const { authToken, expiresAt } = await mintInteractionAuthToken({
    apiKey,
    interactionId,
    fetchImpl,
  });

  return {
    interactionId,
    authToken,
    expiresAt,
    webrtcUrl: `${GEMINI_API_BASE}/interactions/${encodeURIComponent(interactionId)}:webrtc`,
    model: MODELS.LIVE,
    mode: safeMode,
    persona: safeMode === 'rehearse' ? safePersona : undefined,
    contextPreset,
    thinkingLevel: thinkingLevel === 'medium' ? 'medium' : 'low',
    whisperEnabled: safeMode === 'rehearse' ? true : Boolean(whisperEnabled),
  };
}
