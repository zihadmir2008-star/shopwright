import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/**
 * Proves the tracked tree is self-sufficient: a fresh clone installs, type-checks
 * and validates.
 *
 * Every other check in this repository runs against the working tree, where a
 * file that was never committed could quietly satisfy a dependency. A clone
 * contains only what git tracks, so if the release depends on something
 * untracked — a generated file, an environment file, a file that only exists
 * because it was created by hand — this is where it shows up.
 *
 *   node tools/verify-clean-clone.mjs
 *
 * The clone is left in place on success so the result can be inspected; the
 * path is printed at the end.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLONE = path.join(path.dirname(ROOT), '.clean-clone-check');

const steps = [];
let failed = false;

function run(label, command, args, cwd, extraEnv = {}) {
  // npm is a shell shim, not an executable: on Windows `npm` is `npm.cmd`,
  // which `spawnSync` cannot run without a shell, and a shell would re-quote
  // the arguments. Running the CLI's JavaScript entry point through node avoids
  // both problems and behaves the same on every platform.
  if (command === 'npm') {
    const cli = path.join(
      path.dirname(process.execPath),
      'node_modules',
      'npm',
      'bin',
      'npm-cli.js',
    );
    if (fs.existsSync(cli)) {
      command = process.execPath;
      args = [cli, ...args];
    } else {
      command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    }
  }

  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    shell: false,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...extraEnv },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const ok = result.status === 0;
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  steps.push({ label, ok, seconds, output });
  process.stdout.write(`${ok ? 'PASS ' : 'FAIL '} ${label} (${seconds}s)\n`);
  if (!ok) {
    failed = true;
    process.stdout.write(`      ${output.split('\n').slice(-6).join('\n      ')}\n`);
  }
  return ok;
}

/**
 * npm is a shell shim, not an executable: on Windows `npm` is `npm.cmd`, which
 * `spawnSync` cannot run without a shell, and a shell would re-quote the
 * arguments. Running the CLI's JavaScript entry point through node avoids both
 * problems and behaves the same on every platform.
 */
function npmCommand(args, cwd) {
  const cli = path.join(
    path.dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npm-cli.js',
  );
  if (fs.existsSync(cli)) return { command: process.execPath, args: [cli, ...args], cwd };
  return {
    command: process.platform === 'win32' ? 'npm.cmd' : 'npm',
    args,
    cwd,
  };
}

function runNpm(label, args, cwd) {
  const { command, args: allArgs, cwd: dir } = npmCommand(args, cwd);
  return run(label, command, allArgs, dir);
}

process.stdout.write(`clone directory: ${CLONE}\n`);
if (fs.existsSync(CLONE)) {
  // Reuse the previous clone rather than deleting it: reset it to the remote
  // head and clear the working tree so the test starts from the tracked files
  // alone, exactly as a first-time clone would.
  run('reset the existing clone', 'git', ['fetch', '--quiet', 'origin'], CLONE);
  run('hard-reset the existing clone', 'git', ['reset', '--quiet', '--hard', 'origin/main'], CLONE);
  run('clear the existing clone', 'git', ['clean', '-qfd', '-x'], CLONE);
} else {
  run('git clone', 'git', ['clone', '--quiet', ROOT, CLONE], path.dirname(ROOT));
}

// The clone must not contain the working tree's ignored files.
const trackedInClone = spawnSync('git', ['ls-files'], { cwd: CLONE, encoding: 'utf8' }).stdout
  .split('\n')
  .filter(Boolean).length;
process.stdout.write(`      ${trackedInClone} tracked files in the clone\n`);

run(
  'validate the skill package from the clone',
  process.execPath,
  [path.join(CLONE, 'universal-premium-web-architect', 'scripts', 'validate-skill.mjs')],
  CLONE,
);

// The showcase is the reference implementation: install it, restore the install
// scripts npm 11 blocks, and type-check it.
const showcase = path.join(CLONE, 'showcase', 'footwear-store');
run('npm ci in showcase/footwear-store', 'npm', ['ci', '--no-audit', '--no-fund'], showcase);
run(
  'restore the blocked install scripts',
  process.execPath,
  [path.join(CLONE, 'tools', 'run-postinstalls.mjs'), path.join(CLONE, 'showcase', 'footwear-store')],
  CLONE,
);
run('typecheck the showcase from the clone', 'npm', ['run', 'typecheck'], showcase);

// The scenario workspace is a monorepo of five applications.
const scenarios = path.join(CLONE, 'showcase', 'scenarios');
run('npm ci in showcase/scenarios', 'npm', ['ci', '--no-audit', '--no-fund'], scenarios);
run(
  'restore the blocked install scripts (scenarios)',
  process.execPath,
  [path.join(CLONE, 'tools', 'run-postinstalls.mjs'), scenarios],
  CLONE,
);
run('typecheck the five scenario applications', 'npm', ['run', 'typecheck', '--workspaces', '--if-present'], scenarios);

process.stdout.write('\n');
for (const step of steps) {
  if (!step.ok) {
    process.stdout.write(`FAILED: ${step.label}\n`);
  }
}

if (failed) {
  process.stderr.write('\nthe clone does not stand on its own\n');
  process.exit(1);
}

process.stdout.write(
  `\nthe clone stands on its own: ${trackedInClone} tracked files, no untracked dependency.\n` +
    `Left in place for inspection: ${CLONE}\n`,
);
