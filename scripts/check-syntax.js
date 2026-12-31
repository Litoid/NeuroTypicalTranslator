// made by alienGraphs | Syntax check script validating every JS module with node --check

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const IGNORE = new Set(['node_modules', '.git', 'dist', 'coverage']);

// ===== WALK JS FILES =====
function collectJs(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectJs(full, acc);
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) {
      acc.push(full);
    }
  }
  return acc;
}

// ===== VERIFY SYNTAX =====
const files = collectJs(ROOT);
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`Syntax check PASSED across ${files.length} JS modules.`);
