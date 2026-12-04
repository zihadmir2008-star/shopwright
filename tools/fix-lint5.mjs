import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT =
  'D:/Organized/01_Coding_Projects/Skills Dev/E-commerce Web Build Skill/universal-premium-web-architect-release';
const APP = path.join(ROOT, 'showcase', 'footwear-store');
const SRC = path.join(APP, 'src');

/* ---- 1. Restore the Pagination props that the earlier regex over-matched. */
const files = [
  'app/(storefront)/shop/page.tsx',
  'app/(storefront)/search/page.tsx',
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
];

for (const rel of files) {
  const file = path.join(SRC, rel);
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/(<Pagination\b[\s\S]*?)(\/>)/g, (match, head, tail) => {
    if (head.includes('page={page}')) return match;
    return `${head}\n        page={page}\n        pages={pages}\n      ${tail}`;
  });
  if (after !== before) {
    fs.writeFileSync(file, after, 'utf8');
    console.log(`restored Pagination props in ${rel}`);
  }
}

/* ---- 2. List every remaining lint finding, with file and line. */
const eslintJs = path.join(APP, 'node_modules', 'eslint', 'bin', 'eslint.js');
let raw = '';
try {
  raw = execFileSync(process.execPath, [eslintJs, '.', '--format', 'json'], {
    cwd: APP,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
} catch (error) {
  raw = error.stdout ?? '';
}
if (!raw.trim()) {
  console.log('eslint produced no JSON output');
  process.exit(0);
}

const findings = JSON.parse(raw);
let count = 0;
for (const file of findings) {
  for (const m of file.messages) {
    count++;
    const rel = path.relative(APP, file.filePath);
    console.log(`${rel}:${m.line}:${m.column}  sev${m.severity}  ${m.message}`);
  }
}
console.log(`\n${count} finding(s)`);
