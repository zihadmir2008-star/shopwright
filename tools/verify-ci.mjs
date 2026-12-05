import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Runs the repository's own GitHub Actions workflow locally.
 *
 * The brief says the CI workflow must actually execute successfully before its
 * badge is presented as passing. This script reads
 * `.github/workflows/validate-skill.yml`, extracts every `run:` block, and
 * executes it with bash exactly as the runner would — so there is one source of
 * truth (the workflow file) and no copy to drift.
 *
 *   node tools/verify-ci.mjs
 *
 * The `uses:` steps (checkout, setup-node) are host actions and are reported
 * as skipped, not as passed.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'validate-skill.yml');

const BASH = ['C:\\Program Files\\Git\\bin\\bash.exe', '/usr/bin/bash', 'bash'].find((candidate) => {
  if (candidate === 'bash') return true;
  return fs.existsSync(candidate);
});

if (!BASH) {
  process.stderr.write('no bash available — cannot execute the workflow locally\n');
  process.exit(1);
}

const lines = fs.readFileSync(WORKFLOW, 'utf8').split('\n');

/**
 * A deliberately small parser for the subset of YAML this workflow uses:
 * `jobs:` at column 0, a job name at two spaces, `steps:` at four, a step at
 * six and a step attribute at eight.
 */
function parseWorkflow() {
  const jobs = [];
  let inJobs = false;
  let job = null;
  let step = null;
  let inRun = false;
  let runIndent = 0;
  const runBuffer = [];

  const flushStep = () => {
    if (step) {
      job.steps.push(step);
      step = null;
    }
  };

  for (const line of lines) {
    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();

    if (indent === 0) {
      // A blank line is not a top-level key and must not reset the context.
      if (trimmed !== '') inJobs = trimmed === 'jobs:';
      continue;
    }
    if (!inJobs) continue;

    // A `run: |` block owns every following line until the indentation drops
    // back, so it is handled before anything else can claim the line.
    if (inRun) {
      if (trimmed === '' || indent > runIndent) {
        runBuffer.push(line.slice(Math.min(line.length, runIndent + 2)));
        continue;
      }
      inRun = false;
      if (step) step.run = runBuffer.join('\n');
    }

    if (/^ {2}[A-Za-z0-9_-]+:\s*$/.test(line)) {
      flushStep();
      job = { name: line.trim().replace(':', ''), steps: [] };
      jobs.push(job);
      continue;
    }
    if (!job) continue;

    // A new step starts with "- " at six spaces.
    const stepStart = line.match(/^ {6}- (.*)$/);
    if (stepStart) {
      flushStep();
      const body = stepStart[1];
      const attr = body.match(/^(name|uses|run|working-directory):\s*(.*)$/);
      step = { name: body, run: null, uses: null, workingDirectory: null };
      if (attr) {
        const [, key, value] = attr;
        if (key === 'uses') step.uses = value;
        else if (key === 'working-directory') step.workingDirectory = value;
        else if (key === 'run') {
          if (value.trim() === '|' || value.trim() === '>') {
            inRun = true;
            runIndent = indent;
            runBuffer.length = 0;
          } else {
            step.run = value;
          }
        } else if (key === 'name') {
          step.name = value;
        }
      }
      continue;
    }

    // A step attribute that is not the first one, at eight spaces.
    const attr = line.match(/^ {8}(name|uses|run|working-directory):\s*(.*)$/);
    if (attr && step) {
      const [, key, value] = attr;
      if (key === 'uses') step.uses = value;
      else if (key === 'working-directory') step.workingDirectory = value;
      else if (key === 'run') {
        if (value.trim() === '|' || value.trim() === '>') {
          inRun = true;
          runIndent = indent;
          runBuffer.length = 0;
        } else {
          step.run = value;
        }
      } else if (key === 'name') {
        step.name = value;
      }
      continue;
    }

    if (inRun) {
      if (trimmed === '' || indent > runIndent) {
        runBuffer.push(line.slice(Math.min(line.length, runIndent + 2)));
        continue;
      }
      inRun = false;
      if (step) step.run = runBuffer.join('\n');
    }
  }
  // A `run: |` block that runs to the end of the file has no closing line.
  if (inRun && step) step.run = runBuffer.join('\n');
  flushStep();
  return jobs;
}

const results = [];

/**
 * Frees the ports this workflow uses before it runs.
 *
 * On a GitHub runner every job is a fresh virtual machine, so this never comes up.
 * Locally it matters: the showcase job starts PostgreSQL in the background and
 * leaves it running, and the embedded PostgreSQL binaries stay open for as long as
 * the server holds them. The next run's `npm ci` then cannot delete that folder —
 * `EPERM: operation not permitted, unlink` — and the whole job fails for a reason
 * that has nothing to do with the workflow.
 *
 * So the local runner does what a runner does implicitly: it starts from a clean
 * machine. The ports are the ones the workflow and the showcase use.
 */
const PORTS_IN_USE = [3000, 3101, 3102, 3103, 3104, 3105, 55432, 55440];

function freePorts(ports) {
  const freed = [];
  if (process.platform !== 'win32') {
    for (const port of ports) {
      const listed = spawnSync('lsof', ['-ti', `tcp:${port}`], { encoding: 'utf8' });
      if (listed.error) break; // lsof is not installed; nothing to free this way
      const pids = (listed.stdout ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      for (const pid of pids) {
        spawnSync('kill', ['-9', pid]);
        freed.push(port);
      }
    }
    return freed;
  }

  const netstat = spawnSync('netstat', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
  if (netstat.status !== 0) return freed;

  const wanted = new Set(ports.map(String));
  for (const line of netstat.stdout.split('\n')) {
    const columns = line.trim().split(/\s+/);
    if (columns.length < 5) continue;
    const [protocol, local] = columns;
    const state = columns[columns.length - 2];
    const pid = columns[columns.length - 1];
    if (protocol !== 'TCP' || state !== 'LISTENING') continue;
    const port = local.slice(local.lastIndexOf(':') + 1);
    if (!wanted.has(port)) continue;
    const result = spawnSync('taskkill', ['/PID', pid, '/T', '/F'], { encoding: 'utf8' });
    if (result.status === 0) freed.push(Number(port));
  }
  return freed;
}

{
  const freed = freePorts(PORTS_IN_USE);
  if (freed.length > 0) {
    process.stdout.write(`freed ports already in use: ${[...new Set(freed)].sort((a, b) => a - b).join(', ')}\n`);
    // Give the operating system a moment to release the file handles.
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

for (const job of parseWorkflow()) {
  process.stdout.write(`\n=== job: ${job.name} ===\n`);
  for (const step of job.steps) {
    if (step.uses) {
      process.stdout.write(`SKIP  ${step.name} (host action: ${step.uses})\n`);
      results.push({ job: job.name, step: step.name, status: 'skipped', reason: 'host action' });
      continue;
    }
    if (!step.run) {
      process.stdout.write(`SKIP  ${step.name} (no run block)\n`);
      results.push({ job: job.name, step: step.name, status: 'skipped' });
      continue;
    }

    const cwd = step.workingDirectory ? path.join(ROOT, step.workingDirectory) : ROOT;
    const started = Date.now();

    // The step is resolved on the process *exit* event, not on the end of the
    // output pipe. A step that backgrounds a server (`npm run db:start &`)
    // leaves that server holding the pipe open, and waiting for EOF would hang
    // forever even though the step itself has finished.
    const outcome = await new Promise((resolve) => {
      const child = spawn(BASH, ['-euo', 'pipefail', '-c', step.run], {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let out = '';
      child.stdout.on('data', (chunk) => {
        out += chunk.toString();
      });
      child.stderr.on('data', (chunk) => {
        out += chunk.toString();
      });
      child.on('error', (error) => resolve({ code: -1, out: `${out}${error.message}` }));
      child.on('exit', (code) => resolve({ code: code ?? -1, out }));
    });

    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const ok = outcome.code === 0;
    const tail = outcome.out.trim().split('\n').slice(-3).join(' | ');
    process.stdout.write(`${ok ? 'PASS ' : 'FAIL '} ${step.name} (${seconds}s)\n`);
    if (tail) process.stdout.write(`      ${tail}\n`);
    results.push({
      job: job.name,
      step: step.name,
      status: ok ? 'passed' : 'failed',
      exitCode: outcome.code,
      seconds: Number(seconds),
      tail,
    });
  }
}

const passed = results.filter((r) => r.status === 'passed').length;
const failed = results.filter((r) => r.status === 'failed').length;
const skipped = results.filter((r) => r.status === 'skipped').length;

const outFile = path.join(ROOT, 'validation', 'ci', 'ci-verification.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  `${JSON.stringify({ verifiedAt: new Date().toISOString(), bash: BASH, passed, failed, skipped, results }, null, 2)}\n`,
  'utf8',
);

process.stdout.write(`\n${passed} passed, ${failed} failed, ${skipped} skipped (host actions)\n`);
process.stdout.write(`written to ${path.relative(ROOT, outFile)}\n`);
process.exit(failed === 0 ? 0 : 1);
