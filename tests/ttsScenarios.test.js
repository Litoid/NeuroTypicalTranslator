// made by alienGraphs | Unit and integration tests for Gemini TTS WAV wrapping and 3-scenario generator

import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from '../server/index.js';
import { wrapPcmAsWav } from '../server/services/geminiTts.js';

// ===== HELPERS =====
async function withTestServer(options, fn) {
  const server = createServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// ===== TESTS =====
test('wrapPcmAsWav prepends valid 44-byte RIFF/WAVE PCM header', () => {
  const pcm = Buffer.alloc(1600, 0x12);
  const wav = wrapPcmAsWav(pcm, 24000);
  assert.equal(wav.length, 44 + pcm.length);
  assert.equal(wav.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(wav.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wav.readUInt32LE(40), pcm.length);
});

test('POST /api/tts returns 503 TTS_FALLBACK when keyless and audio/wav when synthesized', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    await withTestServer(
      {
        synthesizeSpeech: async () => ({
          wavBuffer: wrapPcmAsWav(Buffer.alloc(320, 0)),
          voiceName: 'Kore',
        }),
      },
      async (baseUrl) => {
        const resNoKey = await fetch(`${baseUrl}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: 'Hello there' }),
        });
        assert.equal(resNoKey.status, 503);
        const errBody = await resNoKey.json();
        assert.equal(errBody.code, 'TTS_FALLBACK');

        const resOk = await fetch(`${baseUrl}/api/tts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-gemini-api-key': 'AIza-test-key-for-tts-unit-test',
          },
          body: JSON.stringify({
            text: 'Whenever you have a minute.',
            deliveryNote: 'rushed, casual',
          }),
        });
        assert.equal(resOk.status, 200);
        assert.equal(resOk.headers.get('content-type'), 'audio/wav');
        const buf = Buffer.from(await resOk.arrayBuffer());
        assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
      },
    );
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('POST /api/scenarios/generate returns exactly 3 scenarios in fallback and AI modes', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    await withTestServer(
      {
        generateStructured: async () => ({
          text: JSON.stringify({
            scenarios: [
              {
                title: 'Soft Scope Creep',
                subtitle: 'Work · Indirect ask',
                speakerRole: 'Product Lead',
                quote: 'Just a tiny tweak before Friday if it is easy.',
                deliveryNote: 'upbeat, slightly hurried',
                sceneNarrative: 'My product lead smiled and said: "Just a tiny tweak before Friday if it is easy."',
                voiceName: 'Charon',
              },
              {
                title: 'Polite Meeting Cut-Off',
                subtitle: 'Work · Time boundary',
                speakerRole: 'Teammate',
                quote: 'Let us take that offline so we stay on track.',
                deliveryNote: 'crisp, glancing at clock',
                sceneNarrative: 'In standup my teammate said: "Let us take that offline so we stay on track."',
                voiceName: 'Kore',
              },
              {
                title: 'Hedged Feedback',
                subtitle: 'Work · Constructive critique',
                speakerRole: 'Reviewer',
                quote: 'Super interesting angle — maybe we simplify step two?',
                deliveryNote: 'warm, hesitant',
                sceneNarrative: 'During review someone said: "Super interesting angle — maybe we simplify step two?"',
                voiceName: 'Puck',
              },
            ],
          }),
        }),
      },
      async (baseUrl) => {
        const resFallback = await fetch(`${baseUrl}/api/scenarios/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contextPreset: 'partner' }),
        });
        assert.equal(resFallback.status, 200);
        const fbBody = await resFallback.json();
        assert.equal(fbBody.scenarios.length, 3);
        assert.equal(fbBody.meta.source, 'curated_fallback');

        const resAi = await fetch(`${baseUrl}/api/scenarios/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-gemini-api-key': 'AIza-test-key-for-scenarios-test',
          },
          body: JSON.stringify({ contextPreset: 'work', thinkingLevel: 'low' }),
        });
        assert.equal(resAi.status, 200);
        const aiBody = await resAi.json();
        assert.equal(aiBody.scenarios.length, 3);
        assert.equal(aiBody.meta.source, 'gemini_helium');
        assert.equal(aiBody.scenarios[0].voiceName, 'Charon');
      },
    );
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});
