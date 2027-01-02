// made by alienGraphs | POST /api/tts route for expressive Gemini scenario voice-overs

import { resolveApiKey } from '../config/models.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';
import { synthesizeExpressiveSpeech } from '../services/geminiTts.js';

// ===== ROUTE HANDLER =====
export async function handleTtsRequest(req, res, options = {}) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, err.status || 400, { error: err.message });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return sendJson(res, 400, { error: 'Provide text to synthesize.' });
  }

  const { key: apiKey } = resolveApiKey(req);
  if (!apiKey) {
    return sendJson(res, 503, {
      code: 'TTS_FALLBACK',
      error: 'No Gemini API key configured for neural voice-over.',
    });
  }

  try {
    const ttsFn = options.synthesizeSpeech || synthesizeExpressiveSpeech;
    const { wavBuffer, voiceName } = await ttsFn({
      apiKey,
      text,
      deliveryNote: typeof body.deliveryNote === 'string' ? body.deliveryNote : '',
      speakerRole: typeof body.speakerRole === 'string' ? body.speakerRole : '',
      voiceName: typeof body.voiceName === 'string' ? body.voiceName : '',
      fetchImpl: options.fetchImpl,
    });

    res.writeHead(200, {
      'Content-Type': 'audio/wav',
      'Content-Length': wavBuffer.length,
      'Cache-Control': 'private, max-age=3600',
      'X-Voice-Name': voiceName,
    });
    res.end(wavBuffer);
  } catch (err) {
    const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 502;
    return sendJson(res, status, {
      code: 'TTS_FALLBACK',
      error: err?.message || 'Voice synthesis failed.',
    });
  }
}
