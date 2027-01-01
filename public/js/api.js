// made by alienGraphs | Browser API client, session-only BYOK store, and media encoder

// ===== SESSION-ONLY BYOK STORE =====
let sessionApiKey = '';

export function getSessionApiKey() {
  return sessionApiKey;
}

export function setSessionApiKey(nextKey) {
  sessionApiKey = String(nextKey || '').trim();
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
