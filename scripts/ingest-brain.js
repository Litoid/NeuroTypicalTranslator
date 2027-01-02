// made by alienGraphs | Owner CLI tool to ingest books, PDFs, TXT, MD, or NotebookLM exports into customLibrary.json

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CUSTOM_LIBRARY_PATH = path.resolve(__dirname, '../server/knowledge/customLibrary.json');
const MAX_CHUNK_CHARS = 760;
const CHUNK_OVERLAP_CHARS = 90;

// ===== TEXT EXTRACTION =====
function readSourceText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.txt' || ext === '.md') {
    return fs.readFileSync(filePath, 'utf8');
  }
  if (ext === '.pdf') {
    try {
      return execFileSync('pdftotext', [filePath, '-'], {
        encoding: 'utf8',
        maxBuffer: 25 * 1024 * 1024,
      });
    } catch {
      throw new Error(`Could not extract PDF text from ${filePath}. Install poppler-utils (pdftotext) or export as .txt/.md.`);
    }
  }
  return '';
}

// ===== CHUNKING & AUTO-TAGGING =====
export function chunkReferenceText(rawText, maxChars = MAX_CHUNK_CHARS) {
  const cleaned = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!cleaned) return [];

  const paragraphs = cleaned.split(/\n\n+/).map((p) => p.trim()).filter((p) => p.length >= 40);
  const chunks = [];
  let buffer = '';

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (buffer) {
        chunks.push(buffer.trim());
        buffer = '';
      }
      for (let i = 0; i < para.length; i += maxChars - CHUNK_OVERLAP_CHARS) {
        const slice = para.slice(i, i + maxChars).trim();
        if (slice.length >= 40) chunks.push(slice);
      }
      continue;
    }

    if ((buffer ? `${buffer}\n\n${para}` : para).length > maxChars) {
      chunks.push(buffer.trim());
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer.trim().length >= 40) chunks.push(buffer.trim());
  return chunks;
}

function inferContexts(text) {
  const lower = text.toLowerCase();
  const contexts = [];
  if (/work|manager|boss|office|meeting|coworker|deadline|trabajo|jefe/.test(lower)) contexts.push('work');
  if (/partner|spouse|relationship|marriage|romantic|pareja|espos/.test(lower)) contexts.push('partner');
  if (/family|parent|mother|father|sibling|relative|familia|mama|papa/.test(lower)) contexts.push('family');
  if (/friend|peer|social|sarcasm|teasing|amigo/.test(lower)) contexts.push('friends');
  if (/everyday|small talk|greeting|errand|stranger|saludo/.test(lower)) contexts.push('everyday');
  return contexts.length ? contexts : ['everyday', 'partner', 'family', 'friends', 'work'];
}

function extractTopTags(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5);
  const counts = new Map();
  for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);
}

export function buildIngestedEntries(rawText, sourceLabel = 'Owner Reference') {
  const chunks = chunkReferenceText(rawText);
  return chunks.map((principle) => {
    const hash = crypto.createHash('sha1').update(principle).digest('hex').slice(0, 12);
    return {
      id: `owner-${hash}`,
      source: sourceLabel,
      contexts: inferContexts(principle),
      modes: ['decode', 'express', 'live', 'rehearse'],
      tags: extractTopTags(principle),
      principle,
    };
  });
}

// ===== CLI ENTRYPOINT =====
function collectFiles(targetPath) {
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  const out = [];
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(full));
    else if (/\.(txt|md|pdf)$/i.test(entry.name)) out.push(full);
  }
  return out;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const targets = process.argv.slice(2);
  if (!targets.length) {
    console.error('Usage: npm run brain:ingest -- <file-or-directory> [...]');
    process.exit(1);
  }
  const existing = fs.existsSync(CUSTOM_LIBRARY_PATH)
    ? JSON.parse(fs.readFileSync(CUSTOM_LIBRARY_PATH, 'utf8'))
    : [];
  const byId = new Map(existing.map((item) => [item.id, item]));
  let added = 0;

  for (const target of targets) {
    for (const file of collectFiles(path.resolve(target))) {
      const label = path.basename(file, path.extname(file));
      const text = readSourceText(file);
      for (const entry of buildIngestedEntries(text, label)) {
        if (!byId.has(entry.id)) added += 1;
        byId.set(entry.id, entry);
      }
    }
  }

  fs.writeFileSync(CUSTOM_LIBRARY_PATH, `${JSON.stringify([...byId.values()], null, 2)}\n`, 'utf8');
  console.log(`Psychology Brain updated: +${added} new chunks (${byId.size} total owner chunks).`);
}
