// made by alienGraphs | Native Gemini REST API client for gemini-helium structured multimodal calls

import { MODELS } from '../config/models.js';

// ===== CONSTANTS =====
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 45_000;

// ===== RESPONSE EXTRACTION =====
export function extractCandidateText(payload) {
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];
  for (const candidate of candidates) {
    const parts = Array.isArray(candidate?.content?.parts)
      ? candidate.content.parts
      : [];
    const textParts = parts
      .filter((part) => !part?.thought && typeof part?.text === 'string')
      .map((part) => part.text);
    if (textParts.length > 0) {
      return textParts.join('').trim();
    }
  }
  return '';
}

// ===== STRUCTURED GENERATE CONTENT =====
export async function generateStructuredHelium({
  apiKey,
  systemInstruction,
  parts,
  responseSchema,
  thinkingLevel = 'low',
  fetchImpl = fetch,
}) {
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(MODELS.DECODE)}:generateContent`;
  const levelUpper = String(thinkingLevel || 'low').toUpperCase();

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts,
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema,
      thinkingConfig: {
        thinkingLevel: levelUpper === 'MEDIUM' ? 'MEDIUM' : 'LOW',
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
      const apiMsg =
        data?.error?.message || `Gemini API returned HTTP ${res.status}.`;
      const err = new Error(apiMsg);
      err.status = res.status;
      throw err;
    }

    const text = extractCandidateText(data);
    if (!text) {
      throw new Error('Gemini Helium returned an empty structured response.');
    }
    return {
      text,
      usageMetadata: data?.usageMetadata || null,
    };
  } finally {
    clearTimeout(timer);
  }
}

// ===== PLAIN TEXT GENERATE CONTENT (AUDIO TRANSCRIPTION) =====
export async function generatePlainHelium({
  apiKey,
  systemInstruction,
  parts,
  maxOutputTokens = 320,
  fetchImpl = fetch,
}) {
  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(MODELS.DECODE)}:generateContent`;
  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      maxOutputTokens,
      thinkingConfig: { thinkingLevel: 'LOW' },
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
      const apiMsg =
        data?.error?.message || `Gemini API returned HTTP ${res.status}.`;
      const err = new Error(apiMsg);
      err.status = res.status;
      throw err;
    }

    const text = extractCandidateText(data);
    if (!text) {
      throw new Error('Could not transcribe audio.');
    }
    return { text };
  } finally {
    clearTimeout(timer);
  }
}
