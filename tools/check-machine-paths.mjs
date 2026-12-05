import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Fails if a tracked file carries a path that belongs to the machine the
 * repository was built on.
 *
 * The repository is public. An absolute path from the build machine leaks the
 * operator's directory layout, and it does not mean anything on anyone else's
 * computer. The three shapes that matter are a Windows drive path, a POSIX
 * home directory, and a Windows profile directory.
 *
 * The drive-letter pattern needs a word boundary in front of the letter, or it
 * matches the tail of every URL in the repository — the `s://` in `https://`
 * is a letter, a colon and a slash.
 *
 *   node tools/check-machine-paths.mjs
 *
 * Exits 0 when the tree is clean, 1 when it is not.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PATTERNS = [
  // A Windows user profile: the operator's home directory.
  { name: 'Windows user profile path', regex: '(^|[^A-Za-z0-9])[A-Za-z]:[\\\\/]{1,2}Users[\\\\/]{1,2}[A-Za-z0-9._-]+' },
  // A POSIX home directory.
  { name: 'POSIX home directory', regex: '/(Users|home)/[A-Za-z0-9._-]+/' },
  // The absolute path of this repository on the machine that built it. The
  // repository's own name is public; the drive and folder above it are not.
  {
    name: 'absolute path of this repository',
    regex: '(^|[^A-Za-z0-9])[A-Za-z]:[\\\\/][^"\'\\n]*[\\\\/]universal-premium-web-architect-release',
  },
];

let failures = 0;

for (const { name, regex } of PATTERNS) {
  let output = '';
  try {
    output = execFileSync('git', ['grep', '-nI', '-E', regex, '--', '.'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // git grep exits 1 when nothing matches, which is the success case.
    if (error.status !== 1) throw error;
    continue;
  }
  const lines = output.trim().split('\n').filter(Boolean);
  if (lines.length === 0) continue;
  failures += lines.length;
  process.stderr.write(`${name}:\n`);
  for (const line of lines.slice(0, 20)) process.stderr.write(`  ${line}\n`);
  if (lines.length > 20) process.stderr.write(`  …and ${lines.length - 20} more\n`);
}

if (failures > 0) {
  process.stderr.write(`\n${failures} machine-specific path(s) in tracked files\n`);
  process.exit(1);
}

process.stdout.write('no machine-specific paths in the tracked files\n');
