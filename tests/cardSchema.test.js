// made by alienGraphs | Unit tests for Attwood prompt builder, schema normalizer, and demos

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MODELS,
  resolveContextPreset,
  resolveThinkingLevel,
} from '../server/config/models.js';
import {
  buildAttwoodDecodeSystemInstruction,
  buildDecodeUserPrompt,
} from '../server/prompts/attwoodPrompt.js';
import { normalizeTranslationCard } from '../server/schemas/cardSchema.js';
import { DEMO_SCENARIOS } from '../server/data/demoScenarios.js';

// ===== MODEL & CONFIG TESTS =====
test('defaults to gemini-helium with low thinking level and allows medium', () => {
  assert.equal(MODELS.DECODE, 'gemini-helium');
  assert.equal(MODELS.LIVE, 'gemini-live-1');
  assert.equal(resolveThinkingLevel(undefined), 'low');
  assert.equal(resolveThinkingLevel('medium'), 'medium');
  assert.equal(resolveThinkingLevel('invalid'), 'low');
  assert.equal(resolveContextPreset('partner'), 'partner');
  assert.equal(resolveContextPreset('unknown'), 'work');
});

// ===== PROMPT TESTS =====
test('Attwood system instruction includes epistemic humility and active context', () => {
  const workPrompt = buildAttwoodDecodeSystemInstruction('work');
  assert.match(workPrompt, /Dr\. Tony Attwood/i);
  assert.match(workPrompt, /Double Empathy/i);
  assert.match(workPrompt, /Never claim certainty/i);
  assert.match(workPrompt, /Workplace/i);

  const userPrompt = buildDecodeUserPrompt({
    text: 'Whenever you have a minute',
    userNote: 'Said quickly',
    hasMedia: true,
    mediaKind: 'audio',
  });
  assert.match(userPrompt, /audio clip/i);
  assert.match(userPrompt, /Whenever you have a minute/);
});

// ===== NORMALIZATION TESTS =====
test('normalizeTranslationCard clamps confidence to 10..85 and fills safe defaults', () => {
  const normalized = normalizeTranslationCard(
    {
      literalWords: 'Sure, whatever works for you.',
      possibilities: [
        { meaning: 'Mild frustration', confidence: 'likely', confidencePercent: 100, evidence: 'Short reply' },
        { meaning: 'Genuine flexibility', confidence: 'possible', confidencePercent: 2, evidence: 'Open phrasing' },
      ],
    },
    { contextPreset: 'partner', thinkingLevel: 'low' },
  );

  assert.equal(normalized.possibilities[0].confidencePercent, 85);
  assert.equal(normalized.possibilities[1].confidencePercent, 10);
  assert.ok(normalized.clarifyingQuestions.length >= 1);
  assert.ok(normalized.responseOptions.length >= 1);
  assert.ok(normalized.attwoodLens.patternName.length > 0);
});

// ===== DEMO DATASET TESTS =====
test('demo scenarios include work and partner examples with valid sample cards', () => {
  assert.equal(DEMO_SCENARIOS.length, 4);
  const presets = new Set(DEMO_SCENARIOS.map((d) => d.contextPreset));
  assert.ok(presets.has('work'));
  assert.ok(presets.has('partner'));

  for (const demo of DEMO_SCENARIOS) {
    const card = normalizeTranslationCard(demo.sampleCard, {
      contextPreset: demo.contextPreset,
      source: 'sample_preview',
    });
    assert.ok(card.literalWords.length > 10);
    assert.ok(card.possibilities.length >= 2);
    assert.ok(card.responseOptions.length >= 2);
    assert.ok(card.clarifyingQuestions.length >= 1);
  }
});
