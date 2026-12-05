import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractZip } from './lib/zip.mjs';

/**
 * The release sequence, in one command.
 *
 *   node tools/release.mjs          # validate, package, verify the archive
 *   node tools/release.mjs --ci     # also execute the CI workflow locally
 *
 * It is deliberately read-only apart from rewriting the release archive, and
 * it never pushes anything: publishing needs an authenticated GitHub, which is
 * a separate, explicit step.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVE = path.join(ROOT, 'universal-premium-web-architect-v1.1.0.zip');
const PACKAGE = path.join(ROOT, 'universal-premium-web-architect');
const WITH_CI = process.argv.includes('--ci');

const steps = [];

/** The validator colours its output; strip the escapes before matching on it. */
function plain(text) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[\d+m/g, '');
}

/** Pulls "65 passed, 0 warning(s), 0 failure(s)" out of the validator output. */
function summarise(out) {
  const pick = (re) => (out.match(re) ?? [''])[0];
  return [
    pick(/\d+ passed/),
    pick(/\d+ warning\(s\)/),
    pick(/\d+ failure\(s\)/),
  ]
    .filter(Boolean)
    .join(', ');
}

function run(command, args, options = {}) {  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (c) => {
      out += c.toString();
    });
    child.stderr.on('data', (c) => {
      out += c.toString();
    });
    child.on('error', (error) => resolve({ code: -1, out: `${out}${error.message}` }));
    child.on('exit', (code) => resolve({ code: code ?? -1, out: plain(out) }));
  });
}

function record(name, ok, detail) {
  steps.push({ name, ok, detail });
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}\n`);
  if (detail) process.stdout.write(`      ${detail}\n`);
}

const validator = path.join(PACKAGE, 'scripts', 'validate-skill.mjs');

// 1. The package itself.
{
  const result = await run(process.execPath, [validator]);
  const summary = summarise(result.out);
  record('Validate the skill package', result.code === 0, summary);
}

// 2. Package the archive (reproducible, forward-slash entry names).
{
  const result = await run(process.execPath, [path.join(ROOT, 'tools', 'package-skill.mjs')]);
  const packaged = (result.out.match(/packaged (\d+) files -> .+ \((\d+) bytes\)/) ?? [])[0];
  record('Package the release archive', result.code === 0, packaged);
}

// 3. Extract the archive and validate the extracted copy.
{
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'upwa-release-'));
  let extracted = 0;
  let unpackOk = true;
  try {
    extracted = extractZip(ARCHIVE, scratch);
  } catch (error) {
    unpackOk = false;
    process.stdout.write(`      ${error.message}\n`);
  }
  const packageDir = path.join(scratch, 'universal-premium-web-architect');
  const validatorPath = path.join(packageDir, 'scripts', 'validate-skill.mjs');
  const result = fs.existsSync(validatorPath)
    ? await run(process.execPath, [validatorPath])
    : { code: 1, out: 'the extracted copy has no validator' };
  const summary = summarise(result.out);
  record(
    'Validate the extracted archive',
    unpackOk && result.code === 0,
    `${extracted} files extracted; ${summary}`,
  );
  fs.rmSync(scratch, { recursive: true, force: true });
}

// 4. Optionally execute the CI workflow locally.
if (WITH_CI) {
  const result = await run(process.execPath, [path.join(ROOT, 'tools', 'verify-ci.mjs')]);
  const summary = (result.out.match(/\d+ passed, \d+ failed, \d+ skipped/) ?? [''])[0];
  record('Execute the CI workflow locally', result.code === 0, summary);
}

// 5. Report the repository state and the remaining publish step.
{
  const log = await run('git', ['log', '--oneline']);
  const status = await run('git', ['status', '--porcelain']);
  const tracked = await run('git', ['ls-files']);
  record(
    'Repository state',
    status.code === 0 && status.out.trim() === '',
    `${log.out.trim().split('\n').length} commits, ${tracked.out.trim().split('\n').filter(Boolean).length} tracked files, ${status.out.trim() ? 'uncommitted changes' : 'clean tree'}`,
  );
}

// 6. Tag the release locally. This is the last step that needs no credentials.
//
// A tag that already exists is not automatically correct. If the package changed
// after the tag was made, the tag points at an older commit and publishing it
// would ship the previous archive. The tag is moved only while it is
// un-pushed — once a remote exists, moving a published tag is somebody else's
// decision, so the script reports it instead.
{
  const existing = await run('git', ['tag', '--list', 'v1.1.0']);
  const remotes = await run('git', ['remote']);

  if (!existing.out.trim()) {
    const result = await run('git', ['tag', '-a', 'v1.1.0', '-m', 'v1.1.0']);
    record('Tag the release', result.code === 0, 'v1.1.0 created locally');
  } else {
    const tagged = await run('git', ['rev-list', '-n', '1', 'v1.1.0']);
    const head = await run('git', ['rev-parse', 'HEAD']);
    const isCurrent = tagged.out.trim() === head.out.trim();

    if (isCurrent) {
      record('Tag the release', true, 'v1.1.0 already exists and points at HEAD');
    } else if (remotes.out.trim()) {
      record(
        'Tag the release',
        false,
        `v1.1.0 points at ${tagged.out.trim().slice(0, 8)}, not HEAD (${head.out.trim().slice(0, 8)}), and a remote exists — move it deliberately`,
      );
    } else {
      const moved = await run('git', ['tag', '-f', '-a', 'v1.1.0', '-m', 'v1.1.0']);
      record(
        'Tag the release',
        moved.code === 0,
        `v1.1.0 was stale (${tagged.out.trim().slice(0, 8)}) and has been moved to HEAD — it was never pushed`,
      );
    }
  }
}

process.stdout.write('\n');
if (!steps.every((step) => step.ok)) {
  process.stdout.write('the release is NOT ready â€” see the failing step above\n');
  process.exit(1);
}

process.stdout.write('Everything local is verified. Publishing still needs an authenticated GitHub:\n\n');
process.stdout.write('  git remote add origin https://github.com/<you>/universal-premium-web-architect.git\n');
process.stdout.write('  git push -u origin main\n');
process.stdout.write('  git push origin v1.1.0\n');
process.stdout.write('  gh release create v1.1.0 universal-premium-web-architect-v1.1.0.zip \\\n');
process.stdout.write('    --title "v1.1.0" --notes "See CHANGELOG.md."\n');
