import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Strips a UTF-8 BOM from text files.
 *
 * PowerShell's `Set-Content -Encoding UTF8` writes a BOM, and PostgreSQL
 * refuses a migration file that starts with one ("character with byte
 * sequence 0xef 0xbb 0xbf has no equivalent in encoding WIN1252").
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SKIP_DIRS = new Set(['node_modules', '.next', '.pgdata', '.git']);
const EXTENSIONS = new Set(['.ts', '.tsx', '.mjs', '.js', '.sql', '.json', '.css', '.md']);

let fixed = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(path.join(dir, entry.name));
      continue;
    }
    if (!EXTENSIONS.has(path.extname(entry.name))) continue;

    const file = path.join(dir, entry.name);
    const buffer = fs.readFileSync(file);
    if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
      fs.writeFileSync(file, buffer.subarray(3));
      fixed += 1;
      process.stdout.write(`stripped BOM: ${path.relative(ROOT, file)}\n`);
    }
  }
}

walk(ROOT);
process.stdout.write(`${fixed} file(s) fixed\n`);
