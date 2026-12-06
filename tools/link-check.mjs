#!/usr/bin/env node
/**
 * Link checker.
 *
 * A repository's links rot quietly: a document is renamed, a file moves, and
 * the link that pointed at it turns into a 404 that nobody notices until a
 * reader hits it. This tool walks every markdown file in the repository's
 * documentation surface and proves that each relative link and each `#anchor`
 * resolves.
 *
 *   node tools/link-check.mjs
 *   node tools/link-check.mjs --json .tooling/link-check.json
 *
 * What it checks
 * --------------
 * - relative markdown links and images: `[text](path)` and `![alt](path)`
 * - relative links inside HTML that markdown files embed: `src="..."`,
 *   `href="..."`
 * - link reference definitions: `[label]: path`
 * - `#anchor` fragments, both in the same file and in another file
 *
 * What it does not check
 * ----------------------
 * Absolute URLs (`https://…`) are not fetched. A link checker that calls the
 * network turns a fast, hermetic check into a slow, flaky one, and a link
 * that is temporarily down is not a link that is wrong.
 *
 * Anchor slugs follow GitHub's own rule: lowercase, punctuation removed,
 * spaces turned into hyphens, and a repeated heading given a numeric suffix.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

/** The files this tool is responsible for. */
const TARGETS = ['README.md'];
const TARGET_DIRS = ['docs'];

const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage', '.pgdata']);
const EXTERNAL = /^(https?:|mailto:|tel:|data:|ftp:|irc:|javascript:|#!)/i;

function parseArgs(argv) {
  const opts = { json: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json') opts.json = path.resolve(argv[++i]);
    else if (argv[i] === '--help') {
      process.stdout.write('usage: node tools/link-check.mjs [--json FILE]\n');
      process.exit(0);
    }
  }
  return opts;
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') && entry.name !== '.github') continue;
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

/** Remove fenced code blocks, so a link inside an example is not checked. */
function stripCodeFences(text) {
  return text.replace(/```[\s\S]*?```/g, '').replace(/~~~[\s\S]*?~~~/g, '');
}

/** GitHub's anchor slug for a heading. */
export function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

/** Every anchor a markdown file exposes, including the numbered duplicates. */
export function anchorsOf(markdown) {
  const anchors = new Set();
  const seen = new Map();

  const headings = markdown.match(/^#{1,6}\s+(.*)$/gm) ?? [];
  for (const raw of headings) {
    const text = raw.replace(/^#{1,6}\s+/, '').replace(/\s+#+\s*$/, '');
    const base = slugify(text);
    if (!base) continue;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    anchors.add(count === 0 ? base : `${base}-${count}`);
  }

  return anchors;
}

function collectTargets(markdown) {
  const targets = [];
  const body = stripCodeFences(markdown);

  // [text](target) and ![alt](target)
  const inline = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const match of body.matchAll(inline)) targets.push({ target: match[1], kind: 'markdown' });

  // [label]: target
  const reference = /^\s*\[([^\]]+)\]:\s*(\S+)\s*$/gm;
  for (const match of body.matchAll(reference)) targets.push({ target: match[2], kind: 'reference' });

  // src="..." and href="..." inside embedded HTML
  const html = /(?:src|href)\s*=\s*"([^"]+)"/g;
  for (const match of body.matchAll(html)) targets.push({ target: match[1], kind: 'html' });

  return targets;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));

  const files = [];
  for (const rel of TARGETS) {
    const full = path.join(ROOT, rel);
    if (fs.existsSync(full)) files.push(full);
  }
  for (const rel of TARGET_DIRS) {
    const full = path.join(ROOT, rel);
    if (fs.existsSync(full)) walk(full, files);
  }

  const anchorCache = new Map();
  function anchorsFor(fullPath) {
    if (!anchorCache.has(fullPath)) {
      anchorCache.set(fullPath, anchorsOf(fs.readFileSync(fullPath, 'utf8')));
    }
    return anchorCache.get(fullPath);
  }

  const problems = [];
  let checked = 0;

  for (const file of files) {
    const markdown = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');

    for (const { target, kind } of collectTargets(markdown)) {
      if (!target || EXTERNAL.test(target)) continue;
      checked++;

      const hashIndex = target.indexOf('#');
      const rawPath = hashIndex === -1 ? target : target.slice(0, hashIndex);
      const anchor = hashIndex === -1 ? null : target.slice(hashIndex + 1);

      let resolved;
      if (rawPath === '') {
        resolved = file;
      } else {
        resolved = path.resolve(path.dirname(file), decodeURIComponent(rawPath));
        if (!resolved.startsWith(ROOT)) {
          problems.push({ file: rel, target, kind, reason: 'points outside the repository' });
          continue;
        }
        if (!fs.existsSync(resolved)) {
          problems.push({ file: rel, target, kind, reason: 'the target does not exist' });
          continue;
        }
      }

      if (anchor) {
        if (!fs.statSync(resolved).isFile()) {
          problems.push({ file: rel, target, kind, reason: `the anchor "#${anchor}" cannot resolve in a directory` });
          continue;
        }
        if (!anchorsFor(resolved).has(anchor.toLowerCase())) {
          problems.push({
            file: rel,
            target,
            kind,
            reason: `the anchor "#${anchor}" does not match any heading in ${path.relative(ROOT, resolved).replace(/\\/g, '/')}`,
          });
        }
      }
    }
  }

  const summary = {
    files: files.length,
    linksChecked: checked,
    problems: problems.length,
  };

  process.stdout.write(`Link check: ${summary.files} files, ${summary.linksChecked} relative links, ${summary.problems} problem(s)\n`);
  for (const problem of problems) {
    process.stdout.write(`  ${problem.file}: [${problem.target}] (${problem.kind}) — ${problem.reason}\n`);
  }

  if (opts.json) {
    fs.mkdirSync(path.dirname(opts.json), { recursive: true });
    fs.writeFileSync(opts.json, `${JSON.stringify({ summary, problems }, null, 2)}\n`, 'utf8');
    process.stdout.write(`wrote ${path.relative(ROOT, opts.json)}\n`);
  }

  if (problems.length > 0) process.exit(1);
  process.stdout.write('every relative link and anchor resolves.\n');
}

main();
