// made by alienGraphs | Integration and unit tests for Phase 3 Express and Rehearse Out Loud

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/index.js';
import {
  clampThermometerLevel,
  normalizeExpressCard,
} from '../server/schemas/expressSchema.js';
import { GeminiLiveWebRtcSession } from '../public/js/liveWebRtc.js';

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

// ===== SCHEMA & NORMALIZER TESTS =====
test('normalizeExpressCard clamps thermometer 1-5 and guarantees 3 canonical phrasings', () => {
  assert.equal(clampThermometerLevel(9), 5);
  assert.equal(clampThermometerLevel(0), 1);
  assert.equal(clampThermometerLevel('invalid', 3), 3);

  const card = normalizeExpressCard(
    {
      thermometer: { level: 99 },
      phrasings: [
        {
          id: 'direct_boundary',
          style: 'Direct Boundary',
          phrasing: 'I need a quiet 15-minute break now.',
          whatItSignals: 'Signals clear self-awareness.',
          whenToUse: 'During sensory spike.',
        },
      ],
    },
    { contextPreset: 'work', thermometerLevel: 4, fallbackRawThought: 'Too loud here.' },
  );

  assert.equal(card.thermometer.level, 5);
  assert.equal(card.rawThought, 'Too loud here.');
  assert.equal(card.phrasings.length, 3);
  assert.deepEqual(
    card.phrasings.map((p) => p.style),
    ['Warm & Collaborative', 'Direct Boundary', 'Buy Processing Time'],
  );
  assert.equal(card.phrasings[1].phrasing, 'I need a quiet 15-minute break now.');
  assert.ok(card.doubleEmpathyBridge.bridgeNote.length > 10);
});

// ===== EXPRESS ENDPOINT TESTS =====
test('GET /api/health reports phase >= 3 and GET /api/express/demos returns public starter list', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.ok(health.phase >= 3);
    assert.equal(health.models.express, 'gemini-helium');

    const demosRes = await fetch(`${baseUrl}/api/express/demos`);
    assert.equal(demosRes.status, 200);
    const { demos } = await demosRes.json();
    assert.equal(demos.length, 3);
    assert.equal(demos[0].sampleCard, undefined);
  });
});

test('POST /api/express returns 400 when rawThought is missing and 503 when keyless without demoId', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer(async (baseUrl) => {
      const badRes = await fetch(`${baseUrl}/api/express`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawThought: '   ' }),
      });
      assert.equal(badRes.status, 400);

      const keylessRes = await fetch(`${baseUrl}/api/express`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawThought: 'I need space right now.', thermometerLevel: 4 }),
      });
      assert.equal(keylessRes.status, 503);
      const data = await keylessRes.json();
      assert.equal(data.code, 'API_KEY_REQUIRED');
    });
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('POST /api/express returns curated sample_preview when keyless with valid demoId', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/express`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demoId: 'work-unplanned-call',
          rawThought: 'I cannot join this call right now.',
          thermometerLevel: 4,
        }),
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.mode, 'sample_preview');
      assert.equal(data.card.phrasings.length, 3);
      assert.equal(data.card.thermometer.level, 4);
    });
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('POST /api/express calls gemini-helium with thinkingLevel LOW/MEDIUM and no sampling params', async () => {
  const captured = [];
  const stubFetch = async (url, init) => {
    captured.push({
      url: String(url),
      key: init?.headers?.['x-goog-api-key'],
      body: JSON.parse(init.body),
    });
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
                      rawThought: 'The lights are too bright and I need 10 minutes.',
                      summaryHeadline: 'Ask for a brief sensory reset clearly.',
                      thermometer: {
                        level: 4,
                        label: 'Sensory / Emotional Overload',
                        regulationTip: 'Step into dim lighting and exhale for 4 counts.',
                      },
                      phrasings: [
                        {
                          id: 'warm_collaborative',
                          style: 'Warm & Collaborative',
                          phrasing: 'I want to stay engaged — give me 10 minutes in a quieter spot and I will be right back.',
                          whatItSignals: 'Signals commitment plus a concrete return time.',
                          whenToUse: 'With a supportive teammate.',
                        },
                        {
                          id: 'direct_boundary',
                          style: 'Direct Boundary',
                          phrasing: 'The lighting here is overwhelming right now. I am stepping out for 10 minutes.',
                          whatItSignals: 'Signals a clear sensory boundary without blame.',
                          whenToUse: 'When energy is low.',
                        },
                        {
                          id: 'buy_processing_time',
                          style: 'Buy Processing Time',
                          phrasing: 'I need 10 minutes to reset before I answer properly — I will message you at 3:15.',
                          whatItSignals: 'Signals reliability via a specific follow-up time.',
                          whenToUse: 'When asked for an immediate decision.',
                        },
                      ],
                      doubleEmpathyBridge: {
                        neurodivergentNeed: 'Sensory relief to stay regulated.',
                        neurotypicalTakeaway: 'A return time reassures them you are not upset with them.',
                        bridgeNote: 'Protecting sensory limits supports better teamwork for everyone.',
                      },
                      rehearsalPrompt: 'Hey, are you ready to jump into the next review?',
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
      const res = await fetch(`${baseUrl}/api/express`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': 'byok-express-test-key-123',
        },
        body: JSON.stringify({
          rawThought: 'The lights are too bright and I need 10 minutes.',
          contextPreset: 'work',
          thinkingLevel: 'medium',
          thermometerLevel: 4,
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.meta.mode, 'live_api');
      assert.equal(data.meta.model, 'gemini-helium');
      assert.equal(data.meta.thinkingLevel, 'medium');
      assert.equal(data.card.phrasings.length, 3);

      assert.equal(captured.length, 1);
      assert.match(captured[0].url, /models\/gemini-helium:generateContent$/);
      assert.equal(captured[0].key, 'byok-express-test-key-123');
      assert.equal(captured[0].body.generationConfig.thinkingConfig.thinkingLevel, 'MEDIUM');
      assert.equal(captured[0].body.generationConfig.temperature, undefined);
      assert.equal(captured[0].body.generationConfig.topP, undefined);
      assert.equal(captured[0].body.generationConfig.topK, undefined);
    },
    { fetchImpl: stubFetch },
  );
});

// ===== REHEARSE OUT LOUD LIVE SESSION TESTS =====
test('POST /api/live/session with mode=rehearse configures gemini-live-1 with emit_rehearsal_feedback tool', async () => {
  const calls = [];
  const stubFetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    if (String(url).endsWith('/v1beta/interactions')) {
      return { ok: true, status: 200, async json() { return { id: 'inter_rehearse_777' }; } };
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          auth_token: 'auth_tokens/rehearse-token-999',
          expires_at: '2026-12-31T21:00:00.000Z',
        };
      },
    };
  };

  await withServer(
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/live/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': 'secret-rehearse-key-999',
        },
        body: JSON.stringify({
          mode: 'rehearse',
          contextPreset: 'partner',
          persona: 'partner',
          thermometerLevel: 3,
          targetScript: 'I care about your day — do you want listening or fixes right now?',
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.mode, 'rehearse');
      assert.equal(data.persona, 'partner');
      assert.equal(data.whisperEnabled, true);
      assert.equal(calls[0].body.model, 'gemini-live-1');
      assert.equal(calls[0].body.store, false);
      assert.equal(calls[0].body.tools[0].name, 'emit_rehearsal_feedback');
      assert.match(calls[0].body.system_instruction, /partner/i);
    },
    { fetchImpl: stubFetch },
  );
});

test('GeminiLiveWebRtcSession dispatches emit_rehearsal_feedback to onToolCall and replies with function_result', () => {
  const toolEvents = [];
  const sent = [];
  const session = new GeminiLiveWebRtcSession({
    sessionInfo: { interactionId: 'inter_rehearse_1', authToken: 'tok', webrtcUrl: 'https://example.invalid' },
    includeModelTranscript: true,
    onToolCall: (evt) => {
      toolEvents.push(evt);
      return true;
    },
  });
  session.dc = { readyState: 'open', send: (raw) => sent.push(JSON.parse(raw)) };

  session.handleFunctionCall({
    event_type: 'function_call',
    call_id: 'call_rh_1',
    name: 'emit_rehearsal_feedback',
    arguments: {
      partnerReply: 'Thanks for asking, I just need to vent for a bit.',
      whatLandedWell: 'You led with warmth before asking for clarity.',
      listenerPerception: 'Reads as supportive and grounded.',
      concreteTweak: 'Nothing needed — this already lands clearly.',
      pacingNote: 'Steady, calm cadence.',
      thermometerCheck: 2,
    },
  });

  assert.equal(toolEvents.length, 1);
  assert.equal(toolEvents[0].name, 'emit_rehearsal_feedback');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].event_type, 'function_result');
  assert.equal(sent[0].is_error, false);
});
