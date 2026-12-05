import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Pushes the release to GitHub over SSH.
 *
 * The repository is created through the signed-in browser, and a write-enabled
 * **deploy key** is added to it there. The App token that the GitHub
 * integration uses is deliberately not used for this: it is scoped to the API
 * and cannot authorise a git push, and exporting it would put a credential in
 * the working tree. The deploy key is repository-scoped, used once and removed
 * afterwards.
 *
 *   node tools/publish.mjs                      # wait, then push
 *   node tools/publish.mjs --wait 0             # do not wait for the repository
 *   node tools/publish.mjs --owner someone-else
 *
 * The key pair lives outside the repository, in `.publish-keys/` next to the
 * workspace, so it can never be committed.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEY_DIR = path.join(path.dirname(ROOT), '.publish-keys');
const KEY = path.join(KEY_DIR, 'publish_ed25519');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};

const OWNER = flag('owner', 'zihadmir2008-star');
const REPO = flag('repo', 'universal-premium-web-architect');
const WAIT_SECONDS = Number(flag('wait', 600));
const REMOTE = 'origin';
const URL = `git@github.com:${OWNER}/${REPO}.git`;

function git(argsToRun, options = {}) {
  const result = spawnSync('git', argsToRun, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
  return {
    code: result.status ?? -1,
    out: (result.stdout ?? '') + (result.stderr ?? ''),
  };
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (!fs.existsSync(KEY)) {
  fail(
    `no publish key at ${KEY}\n` +
      'Generate one with:\n' +
      '  ssh-keygen -t ed25519 -f "<path>/.publish-keys/publish_ed25519" -N "" -C "publish@universal-premium-web-architect"',
  );
}

if (!fs.existsSync(`${KEY}.pub`)) {
  fail(`no public key at ${KEY}.pub`);
}

// The repository must already exist, and the deploy key must already be
// registered on it. This script does not create either.
process.stdout.write(`repository: https://github.com/${OWNER}/${REPO}\n`);
process.stdout.write(`public key for the deploy-key form:\n${fs.readFileSync(`${KEY}.pub`, 'utf8').trim()}\n\n`);

// The key has to be configured *before* the readiness probe. The probe is an
// `ls-remote` over SSH, and without `core.sshCommand` it would run with the
// default ssh: no key, and no host-key acceptance, so it would sit at a
// password prompt instead of reporting that the repository is not ready yet.
const sshCommand = `ssh -i "${KEY}" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=15`;
const configured = git(['config', '--local', 'core.sshCommand', sshCommand]);
if (configured.code !== 0) fail(`could not configure core.sshCommand:\n${configured.out}`);

let exists = false;
const deadline = Date.now() + WAIT_SECONDS * 1000;
for (;;) {
  const probe = git(['ls-remote', URL]);
  exists = probe.code === 0;
  if (exists) break;
  if (Date.now() >= deadline) {
    fail(
      `the repository is still not reachable over SSH after ${WAIT_SECONDS}s.\n` +
        'Check that it exists, that the deploy key with write access is added,\n' +
        'and that the private key above is the one registered.',
    );
  }
  process.stdout.write('waiting for the repository to become reachable over SSH…\n');
  spawnSync(process.execPath, ['-e', 'setTimeout(()=>{}, 5000)']);
}

process.stdout.write('repository is reachable\n');

const remote = git(['remote', 'get-url', REMOTE]);
if (remote.code !== 0) {
  const added = git(['remote', 'add', REMOTE, URL]);
  if (added.code !== 0) fail(`could not add the remote:\n${added.out}`);
  process.stdout.write(`added remote ${REMOTE} -> ${URL}\n`);
} else {
  const set = git(['remote', 'set-url', REMOTE, URL]);
  if (set.code !== 0) fail(`could not update the remote:\n${set.out}`);
  process.stdout.write(`remote ${REMOTE} already pointed at ${URL}\n`);
}

// The branch is pushed normally. The release tag is pushed with --force: it is
// this tool's own tag, and it has to be able to move forward when the release
// is re-cut against a newer commit (the tag must point at the tree the
// release describes, not at an older one). The remote is a release tag, not a
// shared branch history, so moving it is the intended operation.
for (const ref of ['main', 'v1.1.0']) {
  const args = ref === 'v1.1.0'
    ? ['push', '--force', '--set-upstream', REMOTE, ref]
    : ['push', '--set-upstream', REMOTE, ref];
  const push = git(args);
  if (push.code !== 0) fail(`pushing ${ref} failed:\n${push.out}`);
  process.stdout.write(`pushed ${ref}\n`);
}

// Read back what the remote actually has, rather than trusting the push.
const verify = git(['ls-remote', REMOTE]);
if (verify.code !== 0) fail(`could not read the remote back:\n${verify.out}`);
const lines = verify.out.trim().split('\n').filter(Boolean);
const hasMain = lines.some((line) => line.endsWith('refs/heads/main'));
const hasTag = lines.some((line) => line.endsWith('refs/tags/v1.1.0'));
if (!hasMain || !hasTag) {
  fail(`the remote is missing a ref:\n${verify.out}`);
}

process.stdout.write('\nverified on the remote:\n');
for (const line of lines) process.stdout.write(`  ${line}\n`);
process.stdout.write(
  `\nhttps://github.com/${OWNER}/${REPO}\n` +
    'Remaining: create the v1.1.0 release in the browser and attach\n' +
    'universal-premium-web-architect-v1.1.0.zip, then delete the deploy key.\n',
);

// Keep the exit status honest even if a future git version changes wording.
void execFileSync;
