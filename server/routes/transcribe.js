// made by alienGraphs | POST /api/transcribe bilingual EN+ES Gemini audio transcription route

import { resolveApiKey } from '../config/models.js';
import { readJsonBody, sendJson } from '../lib/httpUtils.js';
import { generatePlainHelium } from '../services/geminiRest.js';

// ===== CONSTANTS =====
const MAX_AUDIO_BASE64_CHARS = 10 * 1024 * 1024;

const TRANSCRIBE_SYSTEM_INSTRUCTION = [
  'You are a verbatim multilingual speech-to-text transcriber.',
  'The speaker may freely mix English and Spanish (code-switching) or speak any language within the same sentence.',
  'Transcribe the exact spoken words naturally in the exact language(s) spoken — do NOT translate.',
  'Return ONLY the plain transcript text with proper punctuation and zero commentary, labels, or quotes.',
].join('\n');

// ===== ROUTE HANDLER =====
export async function handleTranscribeRequest(req, res, options = {}) {
  try {
    const body = await readJsonBody(req, 12 * 1024 * 1024);
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : '';
    const data = typeof body.data === 'string' ? body.data.trim() : '';

    if (!mimeType.startsWith('audio/') || !data) {
      return sendJson(res, 400, { error: 'Valid audio clip is required for transcription.' });
    }
    if (data.length > MAX_AUDIO_BASE64_CHARS) {
      return sendJson(res, 413, { error: 'Audio clip is too long. Please keep dictation clips short.' });
    }

    const { key: apiKey } = resolveApiKey(req);
    if (!apiKey) {
      return sendJson(res, 503, {
        code: 'API_KEY_REQUIRED',
        error: 'Add your personal Gemini API key in Settings to use bilingual voice dictation.',
      });
    }

    const result = await generatePlainHelium({
      apiKey,
      systemInstruction: TRANSCRIBE_SYSTEM_INSTRUCTION,
      parts: [
        { inlineData: { mimeType, data } },
        { text: 'Transcribe this audio verbatim, preserving any English/Spanish code-switching.' },
      ],
      fetchImpl: options.fetchImpl || fetch,
    });

    return sendJson(res, 200, { text: result.text.trim() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Transcription failed.';
    const explicitStatus = Number(err?.status);
    const status =
      explicitStatus === 400 || explicitStatus === 413 || explicitStatus === 429 || explicitStatus === 503
        ? explicitStatus
        : explicitStatus === 401 || explicitStatus === 403 || /API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)
          ? 401
          : 500;

    return sendJson(res, status, {
      error:
        status === 401
          ? 'API key was rejected. Check your key in Settings and try again.'
          : `Could not transcribe voice right now: ${message}`,
    });
  }
}
