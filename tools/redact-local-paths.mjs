import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * One-shot: removes machine-specific paths from tracked files before the
 * repository is published publicly.
 *
 * The release repo was built on one machine, and a few artefacts recorded the
 * absolute path it was built on — including the operator's home directory. That
 * is not a secret, but it is not something a public repository should carry,
 * and the absolute paths also make the files machine-specific.
 *
 * What it changes:
 *   - tools/fix-lint*.mjs      hardcoded ROOT  -> a path resolved from the file
 *   - validation/rls-test-run.txt               -> redacted invocation + relative run root
 *   - validation/scenario-results/capture-report.json -> repo-relative screenshot paths
 *   - validation/final-acceptance-report.md     -> the stray-directory path, generalised
 *
 * It is idempotent: running it twice changes nothing the second time.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const edits = [];

// --- tools/fix-lint*.mjs — resolve the paths from the script location ----------
for (const name of fs.readdirSync(path.join(ROOT, 'tools')).filter((f) => /^fix-lint\d*\.mjs$/.test(f))) {
  const file = path.join(ROOT, 'tools', name);
  const before = fs.readFileSync(file, 'utf8');
  const after = before
    .replace(
      /const ROOT =\r?\n?\s*'D:\/Organized[^']*';/,
      "const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');",
    )
    .replace(
      /const ROOT = 'D:\/Organized[^']*';/,
      "const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');",
    )
    .replace(
      /const APP =\r?\n?\s*'D:\/Organized[^']*\/showcase\/footwear-store\/src';/,
      "const APP = path.join(\n  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),\n  'showcase', 'footwear-store', 'src',\n);",
    );
  if (after === before) continue;
  if (!after.includes('fileURLToPath')) {
    after = after.replace(
      "import path from 'node:path';",
      "import path from 'node:path';\nimport { fileURLToPath } from 'node:url';",
    );
  }
  edits.push({ file: path.relative(ROOT, file), before, after });
}

// --- validation/rls-test-run.txt ------------------------------------------------
{
  const file = path.join(ROOT, 'validation', 'rls-test-run.txt');
  const before = fs.readFileSync(file, 'utf8');
  const after = before
    .replace(/\+ & "C:\\Users\\[^"]*"/g, '+ & "<node>" "<script>"')
    .replace(/RUN\s+v[\d.]+ D:\/Organized[^ \r\n]*/g, 'RUN  v5.1.2 showcase/footwear-store');
  edits.push({ file: path.relative(ROOT, file), before, after });
}

// --- validation/scenario-results/capture-report.json ----------------------------
{
  const file = path.join(ROOT, 'validation', 'scenario-results', 'capture-report.json');
  const before = fs.readFileSync(file, 'utf8');
  // The file stores JSON-escaped Windows paths: the separator is two literal
  // backslashes. Strip everything up to and including the repository directory,
  // leaving a repo-relative path.
  const after = before.replace(
    /"file": "[^"]*?universal-premium-web-architect-release\\\\/g,
    '"file": "',
  );
  // Forward slashes: the path now describes a file in the repository, and it
  // has to mean the same thing on a Linux runner.
  const normalised = after.replace(/"file": "([^"]*)"/g, (_match, value) => `"file": "${value.replace(/\\\\/g, '/')}"`);
  edits.push({ file: path.relative(ROOT, file), before, after: normalised });
}

// --- validation/final-acceptance-report.md --------------------------------------
{
  const file = path.join(ROOT, 'validation', 'final-acceptance-report.md');
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(
    /A file was written once to `[^`]*`/,
    'A file was written once to a mistyped path outside the workspace (`D:\\…`)',
  );
  edits.push({ file: path.relative(ROOT, file), before, after });
}

let changed = 0;
for (const edit of edits) {
  if (edit.before === edit.after) continue;
  fs.writeFileSync(path.join(ROOT, edit.file), edit.after, 'utf8');
  changed++;
  console.log(`updated   ${edit.file}`);
}
console.log(`\n${changed} file(s) changed`);
