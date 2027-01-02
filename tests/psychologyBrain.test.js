// made by alienGraphs | Tests for silent Owner Psychology Brain retrieval, prompt grounding, and ingestion

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildIngestedEntries, chunkReferenceText } from '../scripts/ingest-brain.js';
import { buildAttwoodDecodeSystemInstruction } from '../server/prompts/attwoodPrompt.js';
import { buildAttwoodExpressSystemInstruction } from '../server/prompts/expressPrompt.js';
import { buildLiveListenSystemInstruction } from '../server/prompts/livePrompt.js';
import { buildLiveRehearseSystemInstruction } from '../server/prompts/rehearsePrompt.js';
import {
  buildSilentBrainContext,
  getBrainStats,
  retrieveBrainPassages,
} from '../server/services/psychologyBrain.js';

// ===== RETRIEVAL TESTS =====
test('Psychology Brain loads core library and prioritizes context-matched passages', () => {
  const stats = getBrainStats();
  assert.equal(stats.active, true);
  assert.ok(stats.coreEntries >= 10);

  const workHits = retrieveBrainPassages({
    query: 'whenever you have a spare minute tighten up the deck',
    contextPreset: 'work',
    mode: 'decode',
    limit: 3,
  });
  assert.equal(workHits.length, 3);
  assert.equal(workHits[0].id, 'attwood-hidden-curriculum-work');

  const familyHits = retrieveBrainPassages({
    query: 'mi mamá siempre me pide que me quede más tiempo en la reunión familiar',
    contextPreset: 'family',
    mode: 'express',
    limit: 3,
  });
  assert.ok(familyHits.some((p) => p.id === 'attwood-family-boundaries'));

  const overloadHits = retrieveBrainPassages({
    query: 'the room is too loud and my brain is fried',
    contextPreset: 'work',
    mode: 'express',
    thermometerLevel: 5,
    limit: 3,
  });
  assert.equal(overloadHits[0].id, 'attwood-emotional-thermometer');
});

// ===== SILENT GROUNDING TESTS =====
test('All 4 modes inject Silent Clinical Knowledge Brain with no-citation instruction', () => {
  const decodePrompt = buildAttwoodDecodeSystemInstruction('partner', {
    query: 'I am fine, do whatever you want',
  });
  const expressPrompt = buildAttwoodExpressSystemInstruction({
    contextPreset: 'family',
    thermometerLevel: 4,
    query: 'I need quiet time during dinner',
  });
  const livePrompt = buildLiveListenSystemInstruction({ contextPreset: 'everyday' });
  const rehearsePrompt = buildLiveRehearseSystemInstruction({
    contextPreset: 'partner',
    targetScript: 'I care about you and need 10 minutes to decompress.',
    thermometerLevel: 3,
  });

  for (const prompt of [decodePrompt, expressPrompt, livePrompt, rehearsePrompt]) {
    assert.match(prompt, /SILENT CLINICAL KNOWLEDGE BRAIN/);
    assert.match(prompt, /NEVER display book titles, citations, or reference labels/);
  }

  const standalone = buildSilentBrainContext({
    query: 'practice smiling with facial muscles',
    contextPreset: 'everyday',
    mode: 'live',
  });
  assert.match(standalone, /facial/i);
});

// ===== INGESTION CHUNKING & DEDUP TESTS =====
test('ingest-brain chunks long reference notes and generates deterministic IDs', () => {
  const sample = [
    'Dr. Tony Attwood explains that autistic adults often experience heightened sensory processing load in open-plan offices and busy family dinners.',
    '',
    'Using concrete time-bounded breaks helps neurotypical partners and colleagues understand that stepping away is a sensory reset rather than emotional rejection.',
  ].join('\n');

  const chunks = chunkReferenceText(sample, 200);
  assert.equal(chunks.length, 2);

  const entriesA = buildIngestedEntries(sample, 'Attwood Notes');
  const entriesB = buildIngestedEntries(sample, 'Attwood Notes');
  assert.equal(entriesA.length, entriesB.length);
  assert.equal(entriesA[0].id, entriesB[0].id);
  assert.ok(entriesA[0].contexts.includes('work'));
  assert.ok(entriesA[0].contexts.includes('family'));
});
