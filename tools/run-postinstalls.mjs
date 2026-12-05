import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Runs the two dependency install scripts that npm 11 refuses to run.
 *
 * npm 11.21 blocks a dependency's `postinstall` by default and prints
 *
 *     npm warn install-scripts esbuild@0.28.2 (postinstall: node install.js)
 *     npm warn install-scripts Run `npm install-scripts ls` to review, ...
 *
 * Two of those blocked scripts matter here:
 *
 *   1. `esbuild` downloads and links its native binary. Without it `tsx`
 *      dies with a missing-platform error, so `npm run db:migrate` fails
 *      with `command failed ... tsx src/db/migrate.ts` — a failure that
 *      looks like a bug in the migration and is not one.
 *   2. `@embedded-postgres/<platform>` hydrates the PostgreSQL binary
 *      symlinks. Without it the embedded server has no `initdb`/`postgres`
 *      to start.
 *
 * The obvious fix — `npm rebuild`, or `npm install-scripts approve --all` —
 * is either ineffective (`npm rebuild` is subject to the same block) or
 * too broad (approving every install script in the tree turns off a
 * supply-chain protection to work around two known packages). This script
 * runs exactly those two, explicitly, and then proves the result.
 *
 * It is dependency-free, Node 18+, and platform-aware: the embedded
 * PostgreSQL platform package is found by reading what npm actually
 * installed rather than by hard-coding a platform name.
 *
 *   node tools/run-postinstalls.mjs [workspace-directory]
 */

const workspace = path.resolve(process.argv[2] ?? process.cwd());
const nodeModules = path.join(workspace, 'node_modules');

if (!fs.existsSync(nodeModules)) {
  process.stderr.write(`no node_modules in ${workspace}; run npm ci first\n`);
  process.exit(1);
}

/** Every installed directory matching a package name, hoisted or nested. */
function findPackages(name) {
  const found = [];
  const roots = [
    path.join(nodeModules, name),
    path.join(nodeModules, ...name.split('/')),
  ];
  // A nested copy, e.g. node_modules/embedded-postgres/node_modules/@embedded-postgres
  for (const entry of fs.existsSync(nodeModules) ? fs.readdirSync(nodeModules, { withFileTypes: true }) : []) {
    if (!entry.isDirectory()) continue;
    const nested = path.join(nodeModules, entry.name, 'node_modules', ...name.split('/'));
    roots.push(nested);
  }
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      found.push(path.join(root, entry.name));
    }
  }
  return [...new Set(found)];
}

const failures = [];
const ran = [];

function runScript(label, script) {
  const result = spawnSync(process.execPath, [script], {
    cwd: workspace,
    encoding: 'utf8',
    shell: false,
  });
  if (result.status !== 0) {
    failures.push({ label, script, status: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() });
    process.stdout.write(`  FAIL  ${label}\n`);
    return false;
  }
  ran.push(label);
  process.stdout.write(`  ok    ${label}\n`);
  return true;
}

// ---------------------------------------------------------------- esbuild
const esbuildInstall = path.join(nodeModules, 'esbuild', 'install.js');
if (fs.existsSync(esbuildInstall)) {
  runScript('esbuild: node_modules/esbuild/install.js', esbuildInstall);
} else {
  process.stdout.write('  skip  esbuild is not installed in this workspace\n');
}

// ------------------------------------------------- embedded PostgreSQL
const pgPlatforms = findPackages('@embedded-postgres');
if (pgPlatforms.length === 0) {
  process.stdout.write('  skip  embedded-postgres is not installed in this workspace\n');
}
for (const pkgDir of pgPlatforms) {
  const script = path.join(pkgDir, 'scripts', 'hydrate-symlinks.js');
  if (!fs.existsSync(script)) continue;
  runScript(`embedded-postgres: ${path.basename(pkgDir)}/scripts/hydrate-symlinks.js`, script);
}

// ------------------------------------------------------------- verify
// Running the scripts is not evidence; the artifacts are.

// esbuild ships its native binary inside the platform package, either as
// `bin/esbuild` or directly as `<package>/esbuild`.
const esbuildBinary = findPackages('@esbuild')
  .flatMap((dir) => [
    path.join(dir, 'bin', process.platform === 'win32' ? 'esbuild.exe' : 'esbuild'),
    path.join(dir, process.platform === 'win32' ? 'esbuild.exe' : 'esbuild'),
  ])
  .find((candidate) => fs.existsSync(candidate));

if (esbuildBinary) {
  const version = spawnSync(esbuildBinary, ['--version'], { encoding: 'utf8' });
  if (version.status !== 0) {
    failures.push({ label: 'esbuild binary does not run', script: esbuildBinary, status: version.status, output: version.stderr ?? '' });
    process.stdout.write('  FAIL  esbuild binary does not run\n');
  } else {
    process.stdout.write(`  ok    esbuild binary runs (${(version.stdout ?? '').trim()})\n`);
  }
} else if (fs.existsSync(esbuildInstall)) {
  failures.push({ label: 'esbuild platform binary missing', script: esbuildInstall, status: 1, output: 'no @esbuild/<platform> binary on disk' });
  process.stdout.write('  FAIL  esbuild platform binary missing\n');
}

// The embedded PostgreSQL server needs its binaries; the link manifest is
// only meaningful where the platform package declares one.
const pgBinaryNames = ['postgres', 'initdb'];
for (const pkgDir of pgPlatforms) {
  const suffix = process.platform === 'win32' ? '.exe' : '';
  const binDir = path.join(pkgDir, 'native', 'bin');
  const missing = pgBinaryNames.filter((name) => !fs.existsSync(path.join(binDir, `${name}${suffix}`)));
  if (missing.length > 0) {
    failures.push({
      label: `${path.basename(pkgDir)}: PostgreSQL binary missing (${missing.join(', ')})`,
      script: binDir,
      status: 1,
      output: `expected ${binDir}\\${missing.map((n) => `${n}${suffix}`).join(', ')}`,
    });
    process.stdout.write(`  FAIL  ${path.basename(pkgDir)}: PostgreSQL binary missing (${missing.join(', ')})\n`);
    continue;
  }
  process.stdout.write(`  ok    ${path.basename(pkgDir)}: PostgreSQL binaries present\n`);

  const manifest = path.join(pkgDir, 'native', 'pg-symlinks.json');
  if (!fs.existsSync(manifest)) continue;
  let entries = [];
  try {
    entries = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  } catch (error) {
    failures.push({ label: `unreadable ${manifest}`, script: manifest, status: 1, output: String(error) });
    continue;
  }
  if (entries.length === 0) {
    process.stdout.write(`  ok    ${path.basename(pkgDir)}: no links to hydrate on this platform\n`);
    continue;
  }
  const broken = entries.filter(({ target }) => !fs.existsSync(path.resolve(pkgDir, target)));
  if (broken.length > 0) {
    failures.push({
      label: `${path.basename(pkgDir)}: ${broken.length} PostgreSQL link(s) unresolved`,
      script: manifest,
      status: 1,
      output: broken.map((entry) => entry.target).join('\n'),
    });
    process.stdout.write(`  FAIL  ${path.basename(pkgDir)}: ${broken.length} PostgreSQL link(s) unresolved\n`);
  } else {
    process.stdout.write(`  ok    ${path.basename(pkgDir)}: ${entries.length} PostgreSQL link(s) resolve\n`);
  }
}

if (failures.length > 0) {
  process.stderr.write('\npostinstall failures:\n');
  for (const failure of failures) {
    process.stderr.write(`\n  ${failure.label}\n  ${failure.script}\n`);
    if (failure.output) process.stderr.write(`${failure.output}\n`);
  }
  process.exit(1);
}

process.stdout.write(`\n${ran.length} install script(s) run; every checked artifact resolves\n`);
