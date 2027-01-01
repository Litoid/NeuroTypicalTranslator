// made by alienGraphs | Expressive Gemini TTS REST client with 24kHz WAV wrapping and LRU cache

import crypto from 'node:crypto';
import { MODELS } from '../config/models.js';

// ===== CONSTANTS =====
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 25_000;
const PCM_SAMPLE_RATE = 24_000;
const PCM_CHANNELS = 1;
const PCM_BITS_PER_SAMPLE = 16;
const MAX_CACHE_ENTRIES = 30;
const ALLOWED_VOICES = new Set([
  'Kore',
  'Puck',
  'Charon',
  'Fenrir',
  'Aoede',
  'Zephyr',
  'Leda',
  'Orus',
]);

const audioCache = new Map();

// ===== PCM TO WAV HEADER =====
export function wrapPcmAsWav(pcmBuffer, sampleRate = PCM_SAMPLE_RATE) {
  const byteRate = sampleRate * PCM_CHANNELS * (PCM_BITS_PER_SAMPLE / 8);
  const blockAlign = PCM_CHANNELS * (PCM_BITS_PER_SAMPLE / 8);
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(PCM_CHANNELS, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(PCM_BITS_PER_SAMPLE, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// ===== HELPERS =====
function resolveVoiceName(requested, speakerRole = '') {
  const clean = String(requested || '').trim();
  if (ALLOWED_VOICES.has(clean)) return clean;
  const lower = String(speakerRole || '').toLowerCase();
  if (lower.includes('manager') || lower.includes('boss')) return 'Charon';
  if (lower.includes('partner') || lower.includes('spouse')) return 'Aoede';
  if (lower.includes('friend')) return 'Puck';
  return 'Kore';
}

function buildDirectorPrompt({ text, deliveryNote, speakerRole }) {
  const rolePart = speakerRole ? `Speaker role: ${speakerRole}. ` : '';
  const deliveryPart = deliveryNote
    ? `Speak naturally with realistic human emotion and pacing (${deliveryNote}). `
    : 'Speak naturally with realistic human emotion and conversational pacing. ';
  return `${rolePart}${deliveryPart}Say only the following line aloud verbatim:\n\n${text}`;
}

function cacheKeyFor({ text, deliveryNote, voiceName }) {
  return crypto
    .createHash('sha256')
    .update(`${MODELS.TTS}|${voiceName}|${deliveryNote}|${text}`)
    .digest('hex');
}

function storeInCache(key, wavBuffer) {
  if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, wavBuffer);
}

// ===== SYNTHESIS CALL =====
export async function synthesizeExpressiveSpeech({
  apiKey,
  text,
  deliveryNote = '',
  speakerRole = '',
  voiceName = '',
  fetchImpl = fetch,
}) {
  const cleanText = String(text || '').trim().slice(0, 600);
  if (!cleanText) {
    throw new Error('Text is required for speech synthesis.');
  }

  const chosenVoice = resolveVoiceName(voiceName, speakerRole);
  const key = cacheKeyFor({ text: cleanText, deliveryNote, voiceName: chosenVoice });
  if (audioCache.has(key)) {
    return { wavBuffer: audioCache.get(key), voiceName: chosenVoice, cached: true };
  }

  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(MODELS.TTS)}:generateContent`;
  const prompt = buildDirectorPrompt({
    text: cleanText,
    deliveryNote: String(deliveryNote || '').trim().slice(0, 240),
    speakerRole: String(speakerRole || '').trim().slice(0, 120),
  });

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 1.0,
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: chosenVoice },
        },
      },
    },
  };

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
      const msg = data?.error?.message || `Gemini TTS returned HTTP ${res.status}.`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find((p) => p?.inlineData?.data);
    if (!audioPart) {
      throw new Error('Gemini TTS did not return audio data.');
    }

    const mime = String(audioPart.inlineData.mimeType || '');
    const rawBuf = Buffer.from(audioPart.inlineData.data, 'base64');
    const wavBuffer = mime.includes('wav') ? rawBuf : wrapPcmAsWav(rawBuf);

    storeInCache(key, wavBuffer);
    return { wavBuffer, voiceName: chosenVoice, cached: false };
  } finally {
    clearTimeout(timer);
  }
}
