// made by alienGraphs | Static repository quality audit (<=400 LOC, headers, LF, no Dockerfile)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// ===== AUDIT CONFIG =====
const MAX_LINES = 400;
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', 'coverage']);
const CHECK_EXTENSIONS = new Set(['.js', '.ts', '.tsx', '.css', '.html']);

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, acc);
    } else if (CHECK_EXTENSIONS.has(path.extname(entry.name))) {
      acc.push(fullPath);
    }
  }
  return acc;
}

function expectedHeaderPrefix(ext) {
  if (ext === '.css') return '/* made by alienGraphs | ';
  if (ext === '.html') return '<!-- made by alienGraphs | ';
  return '// made by alienGraphs | ';
}

// ===== RUN AUDIT =====
const violations = [];

if (fs.existsSync(path.join(ROOT, 'Dockerfile'))) {
  violations.push('Dockerfile must not exist by default for Cloud Run Node.js deployment.');
}

const files = walk(ROOT);
for (const filePath of files) {
  const rel = path.relative(ROOT, filePath);
  const raw = fs.readFileSync(filePath, 'utf8');

  if (raw.includes('\r\n')) {
    violations.push(`${rel}: contains CRLF line endings (must be LF only).`);
  }

  const lines = raw.split('\n');
  if (lines.length > MAX_LINES) {
    violations.push(`${rel}: ${lines.length} lines exceeds hard cap of ${MAX_LINES}.`);
  }

  const ext = path.extname(filePath);
  const prefix = expectedHeaderPrefix(ext);
  if (!lines[0] || !lines[0].startsWith(prefix)) {
    violations.push(`${rel}: line 1 must start with "${prefix}".`);
  }
}

if (violations.length > 0) {
  console.error('Static audit FAILED:');
  for (const v of violations) console.error(` - ${v}`);
  process.exit(1);
}

console.log(`Static audit PASSED across ${files.length} source files (<= ${MAX_LINES} LOC, headers, LF).`);
