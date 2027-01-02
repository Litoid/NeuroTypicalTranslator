// made by alienGraphs | Browser API client with auto-retry on busy models, local BYOK store, and media encoder

// ===== DEVICE-LOCAL BYOK STORE (NEVER SYNCED TO CLOUD/FIRESTORE) =====
const BYOK_STORAGE_KEY = 'nt_translator_byok_key';
const RETRY_DELAYS_MS = [3000, 4000, 5000];
const BUSY_ERROR_RE = /high demand|busy|overloaded|temporarily unavailable|resource_exhausted|try again|rate limit/i;

function readStoredByok() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return String(window.localStorage.getItem(BYOK_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

let sessionApiKey = readStoredByok();

export function getSessionApiKey() {
  return sessionApiKey;
}

export function setSessionApiKey(nextKey) {
  sessionApiKey = String(nextKey || '').trim();
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (sessionApiKey) {
        window.localStorage.setItem(BYOK_STORAGE_KEY, sessionApiKey);
      } else {
        window.localStorage.removeItem(BYOK_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function clearSessionApiKey() {
  sessionApiKey = '';
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(BYOK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

function buildHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (sessionApiKey) {
    headers['x-gemini-api-key'] = sessionApiKey;
  }
  return headers;
}

// ===== AUTO-RETRY HELPER FOR BUSY / 429 / 503 RESPONSES =====
function isRetryableBusy(status, message, code) {
  if (code === 'API_KEY_REQUIRED' || status === 400 || status === 401 || status === 403 || status === 413) {
    return false;
  }
  if (status === 429 || status === 503) return true;
  return BUSY_ERROR_RE.test(String(message || ''));
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function postJsonWithRetry(
  url,
  payload,
  { fallbackError = 'Request failed.', onRetry = null, maxAttempts = 3, retryDelaysMs = RETRY_DELAYS_MS } = {},
) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) return body;

      const msg = body.error || fallbackError;
      const err = new Error(msg);
      err.code = body.code;
      err.status = res.status;

      if (isRetryableBusy(res.status, msg, body.code)) {
        lastErr = err;
        if (attempt < maxAttempts) {
          const delayMs = retryDelaysMs[attempt - 1] ?? 4000;
          onRetry?.({ attempt: attempt + 1, maxAttempts, delaySec: Math.round(delayMs / 1000) });
          await sleepMs(delayMs);
          continue;
        }
        const finalErr = new Error('Server is busy right now — please try again in a moment.');
        finalErr.code = 'SERVER_BUSY';
        finalErr.status = res.status;
        throw finalErr;
      }
      throw err;
    } catch (err) {
      if (err?.code === 'SERVER_BUSY' || err?.status) throw err;
      lastErr = err;
      if (attempt < maxAttempts) {
        const delayMs = retryDelaysMs[attempt - 1] ?? 4000;
        onRetry?.({ attempt: attempt + 1, maxAttempts, delaySec: Math.round(delayMs / 1000) });
        await sleepMs(delayMs);
        continue;
      }
      throw new Error('Server is busy right now — please try again in a moment.');
    }
  }
  throw lastErr || new Error(fallbackError);
}

// ===== API CALLS =====
export async function fetchHealth() {
  const res = await fetch('/api/health', { headers: buildHeaders() });
  if (!res.ok) throw new Error('Could not reach translation service.');
  return res.json();
}

export async function fetchDemos() {
  const res = await fetch('/api/demos');
  if (!res.ok) throw new Error('Could not load demo scenarios.');
  const data = await res.json();
  return Array.isArray(data.demos) ? data.demos : [];
}

export async function fetchExpressDemos() {
  const res = await fetch('/api/express/demos');
  if (!res.ok) throw new Error('Could not load Express starter scenarios.');
  const data = await res.json();
  return Array.isArray(data.demos) ? data.demos : [];
}

export async function decodeInput(payload, opts = {}) {
  return postJsonWithRetry('/api/decode', payload, {
    fallbackError: 'Decoding failed.',
    onRetry: opts.onRetry,
  });
}

export async function expressThought(payload, opts = {}) {
  return postJsonWithRetry('/api/express', payload, {
    fallbackError: 'Could not generate phrasings.',
    onRetry: opts.onRetry,
  });
}

export async function createLiveSession(payload = {}, opts = {}) {
  return postJsonWithRetry('/api/live/session', payload, {
    fallbackError: 'Could not start Live session.',
    onRetry: opts.onRetry,
  });
}

export async function generateScenarios({ contextPreset, thinkingLevel } = {}, opts = {}) {
  return postJsonWithRetry(
    '/api/scenarios/generate',
    { contextPreset, thinkingLevel },
    {
      fallbackError: 'Could not generate new practice scenarios.',
      onRetry: opts.onRetry,
    },
  );
}

export async function transcribeAudio(payload, opts = {}) {
  return postJsonWithRetry('/api/transcribe', payload, {
    fallbackError: 'Could not transcribe voice.',
    onRetry: opts.onRetry,
  });
}

export async function synthesizeSpeech(payload, signal) {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const err = new Error('Neural TTS unavailable.');
    err.status = res.status;
    throw err;
  }
  return res.blob();
}

// ===== FILE ENCODING =====
export function readFileAsAttachedMedia(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not read file bytes.'));
        return;
      }
      resolve({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        data: result.slice(commaIdx + 1),
      });
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}
