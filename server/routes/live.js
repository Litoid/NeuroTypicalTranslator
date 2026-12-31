// made by alienGraphs | POST /api/live/session route handler for Gemini Live WebRTC sessions

import {
  resolveApiKey,
  resolveContextPreset,
  resolveThinkingLevel,
} from '../config/models.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';
import { provisionLiveSession } from '../services/geminiLive.js';

// ===== VALIDATION =====
const INTERACTION_ID_RE = /^[a-zA-Z0-9._:-]{4,160}$/;

// ===== ROUTE HANDLER =====
export async function handleLiveSessionRequest(req, res, options = {}) {
  try {
    const body = await readJsonBody(req, 64 * 1024);
    const contextPreset = resolveContextPreset(body.contextPreset);
    const thinkingLevel = resolveThinkingLevel(body.thinkingLevel);
    const whisperEnabled = Boolean(body.whisperEnabled);
    const refreshInteractionId =
      typeof body.interactionId === 'string' ? body.interactionId.trim() : '';

    if (refreshInteractionId && !INTERACTION_ID_RE.test(refreshInteractionId)) {
      return sendJson(res, 400, {
        error: 'Invalid interactionId format.',
      });
    }

    const { key: apiKey, source } = resolveApiKey(req);
    if (!apiKey) {
      return sendJson(res, 503, {
        code: 'API_KEY_REQUIRED',
        error:
          'No API key configured yet. Add your Gemini API key in Settings (session-only) or set GEMINI_API_KEY on the server to start Live Listen.',
      });
    }

    const session = await provisionLiveSession({
      apiKey,
      contextPreset,
      thinkingLevel,
      whisperEnabled,
      refreshInteractionId,
      fetchImpl: options.fetchImpl || fetch,
    });

    return sendJson(res, 200, {
      ...session,
      meta: {
        apiKeySource: source,
        store: false,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected Live session error.';
    const explicitStatus = Number(err?.status);
    const status =
      explicitStatus === 400 || explicitStatus === 413
        ? explicitStatus
        : explicitStatus === 401 ||
            explicitStatus === 403 ||
            /API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)
          ? 401
          : 500;

    return sendJson(res, status, {
      error:
        status === 401
          ? 'API key was rejected by Gemini Live API. Check your key in Settings and try again.'
          : `Could not start Live Listen session: ${message}`,
    });
  }
}
