// made by alienGraphs | Integration and unit tests for Phase 2 Gemini Live Listen session and WebRTC events

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/index.js';
import { normalizeLiveCard } from '../public/js/cardNormalizer.js';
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

// ===== BACKEND /api/live/session TESTS =====
test('POST /api/live/session returns 503 API_KEY_REQUIRED when keyless', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/live/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contextPreset: 'work' }),
      });
      assert.equal(res.status, 503);
      const data = await res.json();
      assert.equal(data.code, 'API_KEY_REQUIRED');
    });
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('POST /api/live/session creates gemini-live-1 interaction (store:false, low thinking, emit_translation_card) and mints ephemeral token via BYOK header', async () => {
  const calls = [];
  const stubFetch = async (url, init) => {
    calls.push({
      url: String(url),
      key: init?.headers?.['x-goog-api-key'],
      body: JSON.parse(init.body),
    });

    if (String(url).endsWith('/v1beta/interactions')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return { id: 'inter_live_abc123' };
        },
      };
    }

    if (String(url).endsWith('/v1beta/interactions/inter_live_abc123/auth_tokens')) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            auth_token: 'auth_tokens/0123456789abcdef0123456789abcdef',
            expires_at: '2026-12-31T20:00:00.000Z',
          };
        },
      };
    }

    throw new Error(`Unexpected URL: ${url}`);
  };

  await withServer(
    async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/live/session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': 'secret-byok-key-99999',
        },
        body: JSON.stringify({
          contextPreset: 'partner',
          thinkingLevel: 'low',
          whisperEnabled: false,
        }),
      });

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.interactionId, 'inter_live_abc123');
      assert.equal(data.authToken, 'auth_tokens/0123456789abcdef0123456789abcdef');
      assert.match(data.webrtcUrl, /interactions\/inter_live_abc123:webrtc$/);
      assert.equal(data.model, 'gemini-live-1');
      assert.equal(data.meta.apiKeySource, 'byok');
      assert.equal(data.meta.store, false);
      assert.equal(JSON.stringify(data).includes('secret-byok-key-99999'), false);

      assert.equal(calls.length, 2);
      assert.equal(calls[0].key, 'secret-byok-key-99999');
      assert.equal(calls[0].body.model, 'gemini-live-1');
      assert.equal(calls[0].body.store, false);
      assert.equal(calls[0].body.generation_config.thinking_level, 'low');
      assert.equal(calls[0].body.tools[0].name, 'emit_translation_card');
      assert.equal(calls[0].body.tools[0].type, 'function');
      assert.equal(calls[1].key, 'secret-byok-key-99999');
      assert.ok(calls[1].body.expire_time);
    },
    { fetchImpl: stubFetch },
  );
});

test('POST /api/live/session supports GEMINI_API_KEY env and interactionId token refresh', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'server-env-key-12345678';
  const calls = [];

  const stubFetch = async (url, init) => {
    calls.push({ url: String(url), key: init?.headers?.['x-goog-api-key'] });
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          auth_token: 'auth_tokens/refreshed9999',
          expires_at: '2026-12-31T21:00:00.000Z',
        };
      },
    };
  };

  try {
    await withServer(
      async (baseUrl) => {
        const badRes = await fetch(`${baseUrl}/api/live/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ interactionId: '../bad/path' }),
        });
        assert.equal(badRes.status, 400);

        const res = await fetch(`${baseUrl}/api/live/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ interactionId: 'inter_existing_77' }),
        });
        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(data.interactionId, 'inter_existing_77');
        assert.equal(data.authToken, 'auth_tokens/refreshed9999');
        assert.equal(data.meta.apiKeySource, 'server');
        assert.equal(calls.length, 1);
        assert.match(calls[0].url, /inter_existing_77\/auth_tokens$/);
      },
      { fetchImpl: stubFetch },
    );
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

// ===== CLIENT NORMALIZER & DATACHANNEL PROTOCOL TESTS =====
test('normalizeLiveCard clamps confidencePercent to 10-85 and preserves visual cues', () => {
  const card = normalizeLiveCard(
    {
      literalWords: 'Sure, whatever works for you.',
      summaryHeadline: 'Possible fatigue or quiet hesitation behind polite agreement.',
      visualCues: ['Gaze shifted away', 'Shoulders tense'],
      possibilities: [
        {
          meaning: 'They may feel unheard or tired of debating.',
          confidence: 'likely',
          confidencePercent: 99,
          evidence: 'Flat cadence plus averted gaze.',
        },
      ],
    },
    { contextPreset: 'partner' },
  );

  assert.equal(card.source, 'gemini_live');
  assert.equal(card.possibilities[0].confidencePercent, 85);
  assert.deepEqual(card.visualCues, ['Gaze shifted away', 'Shoulders tense']);
});

test('GeminiLiveWebRtcSession handles emit_translation_card, Decode Now, video frames, and requires_reconnection', async () => {
  const sentEvents = [];
  const cards = [];
  const statuses = [];
  let reconnectCalls = 0;

  const session = new GeminiLiveWebRtcSession({
    sessionInfo: {
      interactionId: 'inter_1',
      authToken: 'auth_tokens/abc',
      expiresAt: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
      webrtcUrl: 'https://example.test/v1beta/interactions/inter_1:webrtc',
    },
    contextPreset: 'work',
    whisperEnabled: false,
    onCard: (c) => cards.push(c),
    onStatus: (s) => statuses.push(s),
  });

  session.dc = {
    readyState: 'open',
    send(payload) {
      sentEvents.push(JSON.parse(payload));
    },
    close() {},
  };

  session.openPeerConnection = async () => {
    reconnectCalls += 1;
  };

  session.handleDataChannelMessage(
    JSON.stringify({
      event_type: 'function_call',
      call_id: 'call_42',
      name: 'emit_translation_card',
      arguments: {
        literalWords: 'Whenever you have a minute.',
        summaryHeadline: 'Likely a soft request for today.',
      },
    }),
  );

  assert.equal(cards.length, 1);
  assert.equal(cards[0].literalWords, 'Whenever you have a minute.');
  assert.equal(sentEvents[0].event_type, 'function_result');
  assert.equal(sentEvents[0].call_id, 'call_42');
  assert.equal(sentEvents[0].is_error, false);

  assert.equal(session.triggerDecodeNow(), true);
  assert.equal(sentEvents[1].event_type, 'input');

  assert.equal(session.sendVideoFrame('abc123jpeg'), true);
  assert.equal(sentEvents[2].event_type, 'input.video.append');
  assert.equal(sentEvents[2].mime_type, 'image/jpeg');
  assert.equal(session.sendVideoFrame('x'.repeat(65_000)), false);

  session.handleDataChannelMessage(
    JSON.stringify({ event_type: 'interaction.requires_reconnection' }),
  );
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(reconnectCalls, 1);
  assert.ok(statuses.includes('reconnecting'));
  assert.ok(sentEvents.some((e) => e.event_type === 'interaction.disconnect'));
});
