// made by alienGraphs | Fast in-memory Owner Psychology Brain retrieval engine (silent grounding for all users)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KNOWLEDGE_DIR = path.resolve(__dirname, '../knowledge');
const CORE_PATH = path.join(KNOWLEDGE_DIR, 'coreLibrary.json');
const CUSTOM_PATH = path.join(KNOWLEDGE_DIR, 'customLibrary.json');

// ===== TOKENIZATION & SCORING HELPERS =====
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'not', 'are', 'was',
  'but', 'you', 'your', 'they', 'them', 'what', 'when', 'how', 'can', 'just', 'about',
  'que', 'con', 'para', 'por', 'una', 'uno', 'los', 'las', 'del', 'como', 'pero', 'muy',
  'estoy', 'esta', 'esto', 'son', 'mas', 'más', 'sin', 'sobre', 'cuando', 'porque',
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function loadJsonArray(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// ===== IN-MEMORY INDEX =====
let cachedEntries = null;

function normalizeEntry(raw, origin) {
  if (!raw || typeof raw !== 'object') return null;
  const principle = String(raw.principle || raw.text || '').trim();
  if (!principle) return null;
  const tags = Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  const contexts = Array.isArray(raw.contexts) ? raw.contexts.map((c) => String(c).toLowerCase()) : [];
  const modes = Array.isArray(raw.modes) ? raw.modes.map((m) => String(m).toLowerCase()) : [];
  const source = String(raw.source || 'Owner Psychology Library').trim();
  const tokenSet = new Set(tokenize(`${principle} ${tags.join(' ')} ${source}`));

  return {
    id: String(raw.id || `${origin}_${Math.random().toString(36).slice(2, 8)}`),
    origin,
    source,
    contexts,
    modes,
    tags,
    principle,
    tokenSet,
  };
}

export function reloadPsychologyBrain() {
  const core = loadJsonArray(CORE_PATH).map((item) => normalizeEntry(item, 'core')).filter(Boolean);
  const custom = loadJsonArray(CUSTOM_PATH).map((item) => normalizeEntry(item, 'custom')).filter(Boolean);
  cachedEntries = [...custom, ...core];
  return cachedEntries;
}

function getEntries() {
  if (!cachedEntries) return reloadPsychologyBrain();
  return cachedEntries;
}

export function getBrainStats() {
  const entries = getEntries();
  const customCount = entries.filter((e) => e.origin === 'custom').length;
  return {
    active: entries.length > 0,
    totalEntries: entries.length,
    coreEntries: entries.length - customCount,
    ownerCustomEntries: customCount,
  };
}

// ===== HYBRID RETRIEVAL =====
export function retrieveBrainPassages({
  query = '',
  contextPreset = 'everyday',
  mode = 'decode',
  thermometerLevel = null,
  limit = 3,
} = {}) {
  const entries = getEntries();
  if (!entries.length) return [];

  const safeContext = String(contextPreset || 'everyday').toLowerCase();
  const safeMode = String(mode || 'decode').toLowerCase();
  const queryTokens = tokenize(query);
  const queryLower = String(query || '').toLowerCase();

  const scored = entries.map((entry) => {
    let score = 0;

    // Prioritize owner-added custom library entries slightly when equally relevant.
    if (entry.origin === 'custom') score += 0.6;

    // Context & mode alignment.
    if (entry.contexts.length === 0 || entry.contexts.includes(safeContext)) {
      score += entry.contexts.length === 1 ? 3.2 : 1.4;
    }
    if (entry.modes.length === 0 || entry.modes.includes(safeMode)) {
      score += 1.2;
    }

    // Thermometer high-load boost.
    if (Number(thermometerLevel) >= 4 && entry.id.includes('thermometer')) {
      score += 3.5;
    }

    // Lexical + phrase tag matching.
    for (const tag of entry.tags) {
      const cleanTag = tag.toLowerCase();
      if (cleanTag.length >= 3 && queryLower.includes(cleanTag)) {
        score += 2.6;
      }
    }
    let tokenHits = 0;
    for (const tok of queryTokens) {
      if (entry.tokenSet.has(tok)) tokenHits += 1;
    }
    if (tokenHits > 0) {
      score += Math.min(8, tokenHits * 1.35);
    }

    return { entry, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(5, limit)))
    .map((item) => item.entry);
}

// ===== SILENT PROMPT GROUNDING BLOCK =====
export function buildSilentBrainContext(params = {}) {
  const passages = retrieveBrainPassages(params);
  if (!passages.length) return '';

  const bullets = passages.map((p, idx) => `${idx + 1}. ${p.principle}`).join('\n');
  return [
    'SILENT CLINICAL KNOWLEDGE BRAIN (HIGHEST PRIORITY REFERENCE):',
    'Prioritize these verified clinical principles above generic assumptions when interpreting or coaching.',
    'Use this knowledge silently behind the scenes — NEVER display book titles, citations, or reference labels in user-facing output.',
    bullets,
  ].join('\n');
}
