// made by alienGraphs | Browser API client, session-only BYOK store, and media encoder

// ===== DEVICE-LOCAL BYOK STORE (NEVER SYNCED TO CLOUD/FIRESTORE) =====
const BYOK_STORAGE_KEY = 'nt_translator_byok_key';
const BYOK_REMEMBER_KEY = 'nt_translator_byok_remember';

function readStoredByok() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return String(window.localStorage.getItem(BYOK_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

function readRememberPref() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    const raw = window.localStorage.getItem(BYOK_REMEMBER_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

let sessionApiKey = readStoredByok();
let rememberOnDevice = readRememberPref();

export function getSessionApiKey() {
  return sessionApiKey;
}

export function isApiKeyRemembered() {
  return rememberOnDevice;
}

export function setApiKeyRemembered(remember) {
  rememberOnDevice = Boolean(remember);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BYOK_REMEMBER_KEY, rememberOnDevice ? 'true' : 'false');
      if (rememberOnDevice && sessionApiKey) {
        window.localStorage.setItem(BYOK_STORAGE_KEY, sessionApiKey);
      } else if (!rememberOnDevice) {
        window.localStorage.removeItem(BYOK_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function setSessionApiKey(nextKey, { remember = rememberOnDevice } = {}) {
  sessionApiKey = String(nextKey || '').trim();
  rememberOnDevice = Boolean(remember);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BYOK_REMEMBER_KEY, rememberOnDevice ? 'true' : 'false');
      if (rememberOnDevice && sessionApiKey) {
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

export async function decodeInput(payload) {
  const res = await fetch('/api/decode', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || 'Decoding failed.');
    err.code = body.code;
    throw err;
  }
  return body;
}

export async function expressThought(payload) {
  const res = await fetch('/api/express', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || 'Could not generate phrasings.');
    err.code = body.code;
    throw err;
  }
  return body;
}

export async function createLiveSession(payload = {}) {
  const res = await fetch('/api/live/session', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || 'Could not start Live session.');
    err.code = body.code;
    throw err;
  }
  return body;
}

export async function generateScenarios({ contextPreset, thinkingLevel } = {}) {
  const res = await fetch('/api/scenarios/generate', {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ contextPreset, thinkingLevel }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || 'Could not generate new practice scenarios.');
  }
  return body;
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
