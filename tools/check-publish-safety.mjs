import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Fails if the repository is not safe to publish.
 *
 * The skill package's own validator scans for credential shapes, but only inside
 * `shopwright/`. This repository is public and the package is a fraction of it:
 * the showcase, the five scenario applications, the docs and the validation
 * artefacts are all published too. This checks the whole tracked tree for the
 * three things that would make a public repository a liability.
 *
 *   1. machine paths   - the build machine's own directories
 *   2. credentials     - real tokens, keys and private key blocks
 *   3. real addresses  - email on a domain that is not reserved for examples
 *
 * Two files are exempt from the scan and the reason is the same for both: they
 * contain the credential patterns *as patterns*, so they match themselves.
 *
 *   node tools/check-publish-safety.mjs
 *
 * Exits 0 when the tree is clean, 1 when it is not.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Files that legitimately contain the patterns they are looking for.
const EXEMPT = [
  'tools/check-publish-safety.mjs',
  'shopwright/scripts/validate-skill.mjs',
];

const PATTERNS = [
  {
    name: 'Windows user profile path',
    regex: '(^|[^A-Za-z0-9])[A-Za-z]:[\\\\/]{1,2}Users[\\\\/]{1,2}[A-Za-z0-9._-]+',
  },
  { name: 'POSIX home directory', regex: '/(Users|home)/[A-Za-z0-9._-]+/' },
  {
    name: 'absolute path of this repository',
    // The repository was renamed to `shopwright`, but a working copy may still
    // sit in a folder named after the old repository. Both are caught.
    regex: '(^|[^A-Za-z0-9])[A-Za-z]:[\\\\/][^"\'\\n]*[\\\\/](universal-premium-web-architect|shopwright)-release',
  },
  { name: 'GitHub token', regex: '\\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}' },
  { name: 'GitHub fine-grained token', regex: '\\bgithub_pat_[A-Za-z0-9_]{50,}' },
  { name: 'AWS access key id', regex: '\\bAKIA[0-9A-Z]{16}\\b' },
  { name: 'Google API key', regex: '\\bAIza[0-9A-Za-z_-]{35}\\b' },
  { name: 'Slack token', regex: '\\bxox[baprs]-[A-Za-z0-9-]{10,}' },
  { name: 'Stripe secret key', regex: '\\bsk_(live|test)_[A-Za-z0-9]{16,}' },
  { name: 'npm token', regex: '\\bnpm_[A-Za-z0-9]{36}\\b' },
  { name: 'private key block', regex: '-----BEGIN (RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----' },
];

// Domains reserved for examples, per RFC 2606 / RFC 6761 / RFC 6762.
const RESERVED_DOMAINS = /\.(test|example|invalid|localhost|local)$/i;

// `git@github.com:owner/repo.git` is an SSH remote, not an address.
const SSH_USER_FORMS = new Set(['git', 'ssh']);

let failures = 0;

function report(label, lines) {
  if (lines.length === 0) return;
  failures += lines.length;
  process.stderr.write(`${label}:\n`);
  for (const line of lines.slice(0, 20)) process.stderr.write(`  ${line}\n`);
  if (lines.length > 20) process.stderr.write(`  …and ${lines.length - 20} more\n`);
}

function grep(regex) {
  let output = '';
  try {
    // `-e` separates the pattern from the options, so a pattern that starts with
    // a dash - the private-key header does - is not read as an option.
    output = execFileSync('git', ['grep', '-nI', '-E', '-e', regex, '--', '.'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // git grep exits 1 when nothing matches, which is the success case.
    if (error.status !== 1) throw error;
    return [];
  }
  return output
    .trim()
    .split('\n')
    .filter(Boolean)
    .filter((line) => !EXEMPT.some((exempt) => line.startsWith(`${exempt}:`)));
}

for (const { name, regex } of PATTERNS) {
  report(name, grep(regex));
}

// An environment file, or anything that looks like one, must not be tracked.
// A `.env.example` is a sanitised template with placeholder values and is
// expected in a project, so it is allowed. The validator checks the same rule.
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
const envFiles = tracked.filter(
  (file) => /(^|\/)\.env(\.|$)/.test(file) && !/\.example$/.test(file),
);
report('committed environment file', envFiles.map((file) => `${file}:1: committed environment file`));

// Email addresses, minus the reserved example domains.
const emailMatches = grep('[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}');
const realAddresses = [];
for (const line of emailMatches) {
  const address = line.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0];
  if (!address) continue;
  const [local, domain] = address.split('@');
  if (SSH_USER_FORMS.has(local.toLowerCase())) continue;
  if (RESERVED_DOMAINS.test(domain)) continue;
  if (domain === 'example.com' || domain === 'example.org' || domain === 'example.net') continue;
  realAddresses.push(line);
}
report('email on a domain that is not reserved for examples', realAddresses);

if (failures > 0) {
  process.stderr.write(`\n${failures} problem(s) in the tracked files\n`);
  process.exit(1);
}

process.stdout.write(
  `publish safety: ${tracked.length} tracked files, no machine paths, no credentials, no real addresses\n`,
);
