// made by alienGraphs | Tests for 5 context presets, bilingual /api/transcribe, and auto-retry on busy models

import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveContextPreset } from '../server/config/models.js';
import { createServer } from '../server/index.js';
import { resolveRehearsePersona } from '../server/prompts/rehearsePrompt.js';
import { postJsonWithRetry } from '../public/js/api.js';

// ===== HELPERS =====
async function startTestServer(options = {}) {
  const server = createServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

// ===== TESTS =====
test('5 distinct context presets map cleanly including Family vs Friends', () => {
  assert.equal(resolveContextPreset('everyday'), 'everyday');
  assert.equal(resolveContextPreset('partner'), 'partner');
  assert.equal(resolveContextPreset('family'), 'family');
  assert.equal(resolveContextPreset('friends'), 'friends');
  assert.equal(resolveContextPreset('work'), 'work');

  assert.equal(resolveRehearsePersona('', 'partner'), 'partner');
  assert.equal(resolveRehearsePersona('', 'family'), 'family');
  assert.equal(resolveRehearsePersona('', 'friends'), 'friend');
  assert.equal(resolveRehearsePersona('', 'work'), 'coworker');
  assert.equal(resolveRehearsePersona('', 'everyday'), 'everyday');
});

test('POST /api/transcribe validates audio, requires key, and returns bilingual transcript', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [{ text: 'I can speak both, así como lo puedo hacer aquí.' }],
          },
        },
      ],
    }),
  });

  const srv = await startTestServer({ fetchImpl: mockFetch });
  try {
    const badRes = await fetch(`${srv.baseUrl}/api/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType: 'image/png', data: 'abc' }),
    });
    assert.equal(badRes.status, 400);

    const keylessRes = await fetch(`${srv.baseUrl}/api/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mimeType: 'audio/webm', data: 'AAAA' }),
    });
    assert.equal(keylessRes.status, 503);

    const okRes = await fetch(`${srv.baseUrl}/api/transcribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': 'test-byok-key-123456',
      },
      body: JSON.stringify({ mimeType: 'audio/webm', data: 'AAAA' }),
    });
    assert.equal(okRes.status, 200);
    const data = await okRes.json();
    assert.equal(data.text, 'I can speak both, así como lo puedo hacer aquí.');
  } finally {
    await srv.close();
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('postJsonWithRetry retries up to 3 times on 503 busy model and recovers', async () => {
  const origFetch = globalThis.fetch;
  let calls = 0;
  const retries = [];

  globalThis.fetch = async () => {
    calls += 1;
    if (calls < 3) {
      return {
        ok: false,
        status: 503,
        json: async () => ({ error: 'This model is currently experiencing high demand.' }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    };
  };

  try {
    const res = await postJsonWithRetry(
      '/api/decode',
      { text: 'hello' },
      {
        maxAttempts: 3,
        retryDelaysMs: [5, 5, 5],
        onRetry: (info) => retries.push(info.attempt),
      },
    );
    assert.equal(res.ok, true);
    assert.equal(calls, 3);
    assert.deepEqual(retries, [2, 3]);
  } finally {
    globalThis.fetch = origFetch;
  }
});
