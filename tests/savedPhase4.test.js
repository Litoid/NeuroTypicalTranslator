// made by alienGraphs | Phase 4 tests for Firebase config endpoint, health phase 4, and text-only saved builders

import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server/index.js';
import {
  buildClarifyingQuestionSavedItem,
  buildDecodedCardSavedItem,
  buildExpressPhrasingSavedItem,
} from '../public/js/savedController.js';

// ===== TEST SERVER HELPER =====
function withServer(fn) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', async () => {
      const { port } = server.address();
      const baseUrl = `http://127.0.0.1:${port}`;
      try {
        await fn(baseUrl);
        server.close(() => resolve());
      } catch (err) {
        server.close(() => reject(err));
      }
    });
  });
}

// ===== PHASE 4 ENDPOINT TESTS =====
test('GET /api/health reports phase >= 4 and firebaseConfigured flag', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.phase >= 4);
    assert.equal(typeof data.firebaseConfigured, 'boolean');
  });
});

test('GET /api/firebase-config returns public web config with named Firestore database', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/firebase-config`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.configured, true);
    assert.equal(typeof data.config.apiKey, 'string');
    assert.equal(typeof data.config.projectId, 'string');
    assert.equal(data.config.firestoreDatabaseId, 'neurotypical-translator-db');
  });
});

// ===== TEXT-ONLY SAVED PAYLOAD TESTS =====
test('Saved item builders produce strictly text-only payloads with zero media fields', () => {
  const decoded = buildDecodedCardSavedItem(
    {
      summaryHeadline: 'Polite deferral without a date',
      literalWords: "Let's circle back next week.",
      toneMarkers: [{ label: 'closing cue', source: 'text' }],
      possibilities: [{ meaning: 'Wants to wrap up now.', confidencePercent: 75 }],
      attwoodLens: { patternName: 'Polite Deferral' },
      media: { mimeType: 'audio/webm', data: 'SHOULD_NOT_BE_SAVED' },
    },
    'work',
  );
  assert.equal(decoded.kind, 'decoded_card');
  assert.equal('media' in decoded, false);
  assert.equal('audio' in decoded, false);
  assert.equal('video' in decoded, false);

  const clarify = buildClarifyingQuestionSavedItem(
    { question: 'Should we pick a 15-min slot Tuesday?', whyItWorks: 'Tests real intent calmly.' },
    { attwoodLens: { patternName: 'Polite Deferral' }, summaryHeadline: 'Polite deferral' },
    'work',
  );
  assert.equal(clarify.kind, 'clarifying_question');
  assert.equal(clarify.primaryText, 'Should we pick a 15-min slot Tuesday?');

  const express = buildExpressPhrasingSavedItem(
    {
      id: 'boundary',
      style: 'Direct Boundary',
      phrasing: 'I need 20 minutes of quiet before I reply.',
      whatItSignals: 'Clear self-regulation without hostility.',
      whenToUse: 'Use when sensory load is high.',
    },
    { thermometer: { level: 4, label: 'Sensory Overload' } },
    'partner',
  );
  assert.equal(express.kind, 'express_phrasing');
  assert.equal(express.contextPreset, 'partner');
  assert.match(express.patternName, /4\/5/);
});
