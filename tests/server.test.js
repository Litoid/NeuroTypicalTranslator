// made by alienGraphs | Integration tests for HTTP routes, validation, and Gemini Helium REST payload

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/index.js';

// ===== TEST SERVER HELPER =====
function withServer(fn, options = {}) {
  return new Promise((resolve, reject) => {
    const server = createServer(options);
    server.listen(0, '127.0.0.1', async () => {
      const address = server.address();
      const baseUrl = `http://127.0.0.1:${address.port}`;
      try {
        await fn(baseUrl);
        server.close(() => resolve());
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

// ===== ROUTE TESTS =====
test('GET /api/health reports gemini-helium decode model and low default depth', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.models.decode, 'gemini-helium');
    assert.equal(data.models.live, 'gemini-live-1');
    assert.equal(data.defaultThinkingLevel, 'low');
  });
});

test('GET / serves the HTML PWA shell cleanly', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /NeuroTypicalTranslator/);
    assert.match(html, /\/manifest\.json/);
    assert.match(html, /\/icon\.svg/);
    assert.match(html, /\/js\/app\.js/);
  });
});

test('GET /manifest.json and /icon.svg serve valid PWA install assets', async () => {
  await withServer(async (baseUrl) => {
    const mRes = await fetch(`${baseUrl}/manifest.json`);
    assert.equal(mRes.status, 200);
    assert.match(mRes.headers.get('content-type') || '', /application\/json/);
    const manifest = await mRes.json();
    assert.equal(manifest.name, 'NeuroTypicalTranslator');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.icons?.[0]?.src, '/icon.svg');

    const iRes = await fetch(`${baseUrl}/icon.svg`);
    assert.equal(iRes.status, 200);
    assert.match(iRes.headers.get('content-type') || '', /image\/svg\+xml/);
    const svg = await iRes.text();
    assert.match(svg, /<svg\b/);
  });
});

test('GET /api/demos returns 3 public scenarios without leaking sampleCard', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/demos`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.demos.length, 3);
    assert.equal('sampleCard' in data.demos[0], false);
  });
});

test('POST /api/decode validates empty payloads and unsupported media types', async () => {
  await withServer(async (baseUrl) => {
    const emptyRes = await fetch(`${baseUrl}/api/decode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contextPreset: 'work' }),
    });
    assert.equal(emptyRes.status, 400);

    const badMimeRes = await fetch(`${baseUrl}/api/decode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contextPreset: 'work',
        media: { mimeType: 'application/pdf', data: 'abc' },
      }),
    });
    assert.equal(badMimeRes.status, 400);
  });
});

test('POST /api/decode serves labeled sample preview for built-in demo when keyless', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/decode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demoId: 'work-vague-deadline',
          text: 'Whenever you have a spare minute',
          contextPreset: 'work',
          thinkingLevel: 'low',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.mode, 'sample_preview');
      assert.equal(data.card.source, 'sample_preview');
      assert.ok(data.card.possibilities.length >= 2);
      assert.ok(data.card.attwoodLens.patternName.length > 0);
    });
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('POST /api/decode sends compliant gemini-helium REST payload with LOW/MEDIUM thinking and no sampling params', async () => {
  let capturedUrl = '';
  let capturedBody = null;
  let capturedKey = '';

  const stubFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedKey = init?.headers?.['x-goog-api-key'] || '';
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      literalWords: "Let's circle back next week.",
                      summaryHeadline: 'Likely wrapping up now without committing to a date.',
                      toneMarkers: [{ label: 'meeting wrap-up', source: 'text' }],
                      visualCues: [],
                      possibilities: [
                        {
                          meaning: 'They want to end this topic for now and revisit later.',
                          confidence: 'likely',
                          confidencePercent: 74,
                          evidence: 'Standard workplace closing phrase.',
                        },
                      ],
                      clarifyingQuestions: [
                        {
                          question: 'Should I put a 15-minute hold on Tuesday?',
                          whyItWorks: 'Tests whether there is real intent to revisit.',
                        },
                      ],
                      responseOptions: [
                        {
                          style: 'Direct & Clear',
                          reply: 'Sounds good — I will send a brief recap and ask about Tuesday.',
                          signals: 'Signals crisp follow-through.',
                        },
                      ],
                      attwoodLens: {
                        patternName: 'Polite Deferral',
                        pragmaticBreakdown: 'Used to close discussions smoothly.',
                        doubleEmpathyNote: 'Explicit dates remove uncertainty.',
                        energyTip: 'Send one calendar hold instead of wondering.',
                      },
                    }),
                  },
                ],
              },
            },
          ],
        };
      },
    };
  };

  await withServer(
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/decode`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': 'test-byok-key-12345',
        },
        body: JSON.stringify({
          text: "Let's circle back next week.",
          contextPreset: 'work',
          thinkingLevel: 'medium',
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.mode, 'live_api');
      assert.equal(data.card.source, 'gemini_helium');
      assert.match(capturedUrl, /models\/gemini-helium:generateContent$/);
      assert.equal(capturedKey, 'test-byok-key-12345');
      assert.equal(capturedBody.generationConfig.thinkingConfig.thinkingLevel, 'MEDIUM');
      assert.equal('temperature' in capturedBody.generationConfig, false);
      assert.equal('topP' in capturedBody.generationConfig, false);
      assert.equal('topK' in capturedBody.generationConfig, false);
    },
    { fetchImpl: stubFetch },
  );
});
