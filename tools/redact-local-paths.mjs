import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Rewrites machine-specific paths in tracked files into repository-relative
 * ones.
 *
 * The repository is public. The artefacts it contains were produced on one
 * machine, and a few of them recorded the absolute path they were produced at
 * — including the operator's home directory. That is not a secret, but it is
 * not something a public repository should carry, and an absolute path does not
 * mean anything on anyone else's computer.
 *
 * Two shapes are rewritten:
 *
 *   - a path that starts at this repository's own directory  -> the part after
 *     it, which is repository-relative;
 *   - a path that starts at a user's profile directory        -> a placeholder.
 *
 * The search is done with the repository root computed at run time rather than
 * with a literal path, so this tool contains no machine-specific string of its
 * own and the CI check that rejects such strings does not flag it.
 *
 *   node tools/redact-local-paths.mjs
 *
 * It is idempotent: a second run finds nothing to change.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const repoLeaf = path.basename(ROOT);

/** Every spelling of the repository root that can appear in a text file. */
const repoPrefixes = [
  `${ROOT}/`,
  `${ROOT}\\`,
  ROOT.replace(/\\/g, '\\\\') + '\\\\',
  ROOT.replace(/\\/g, '\\\\') + '/',
];

let changed = 0;

for (const relative of files) {
  const file = path.join(ROOT, relative);
  let before;
  try {
    before = fs.readFileSync(file, 'utf8');
  } catch {
    continue; // binary or unreadable
  }

  let after = before;
  for (const prefix of repoPrefixes) {
    after = after.split(prefix).join('');
  }
  // A profile directory: the operator's home, under either separator style.
  after = after.replace(/[A-Za-z]:[\\/]{1,2}Users[\\/]{1,2}[A-Za-z0-9._-]+[\\/]{1,2}/g, '<home>/');
  after = after.replace(/\/(?:Users|home)\/[A-Za-z0-9._-]+\//g, '<home>/');

  if (after === before) continue;
  fs.writeFileSync(file, after, 'utf8');
  changed++;
  console.log(`updated   ${relative}`);
}

console.log(`\n${changed} file(s) changed`);
