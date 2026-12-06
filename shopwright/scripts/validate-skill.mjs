#!/usr/bin/env node
/**
 * validate-skill.mjs — validates THIS skill package against the Agent Skills
 * specification and the package's own definition of done.
 *
 * Usage:
 *   node scripts/validate-skill.mjs              # validate the package
 *   node scripts/validate-skill.mjs --quiet      # only print failures + summary
 *   node scripts/validate-skill.mjs --json       # machine-readable result
 *
 * No dependencies. Requires Node.js 18+.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { policiesMissingWithCheck, describePolicy } from './lib/rls-policy-check.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const JSON_MODE = args.includes('--json');
const QUIET = args.includes('--quiet');

/* ------------------------------------------------------------------ */
/* Reporting                                                           */
/* ------------------------------------------------------------------ */

const C = {
  PASS: '\x1b[32mPASS\x1b[0m',
  WARN: '\x1b[33mWARN\x1b[0m',
  FAIL: '\x1b[31mFAIL\x1b[0m',
  OFF: '\x1b[0m',
};

const passes = [];
const warnings = [];
const failures = [];

function pass(id, message) {
  passes.push({ id, message });
  if (!JSON_MODE && !QUIET) console.log(`${C.PASS} ${id} — ${message}`);
}
function warn(id, message) {
  warnings.push({ id, message });
  if (!JSON_MODE) console.log(`${C.WARN} ${id} — ${message}`);
}
function fail(id, message) {
  failures.push({ id, message });
  if (!JSON_MODE) console.log(`${C.FAIL} ${id} — ${message}`);
}

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const REQUIRED_DIRS = ['references', 'templates', 'scripts', 'examples'];

/**
 * The twenty e-commerce module references. Each one is a self-contained
 * specification of one module of the build, and each carries the same seven
 * headings so an agent can rely on the shape.
 */
const MODULE_FILES = [
  'references/modules/01-discovery-and-brief.md',
  'references/modules/02-brand-and-design-system.md',
  'references/modules/03-information-architecture.md',
  'references/modules/04-catalogue.md',
  'references/modules/05-cart-and-pricing.md',
  'references/modules/06-checkout-and-orders.md',
  'references/modules/07-payments.md',
  'references/modules/08-inventory-and-fulfilment.md',
  'references/modules/09-customer-accounts.md',
  'references/modules/10-admin-back-office.md',
  'references/modules/11-cms-and-marketing.md',
  'references/modules/12-seo-and-discoverability.md',
  'references/modules/13-performance.md',
  'references/modules/14-accessibility.md',
  'references/modules/15-internationalisation.md',
  'references/modules/16-analytics-and-consent.md',
  'references/modules/17-email-and-notifications.md',
  'references/modules/18-legal-and-trust.md',
  'references/modules/19-deployment-and-operations.md',
  'references/modules/20-qa-and-release-gate.md',
];

/** The headings every module reference must carry, in this order. */
const MODULE_HEADINGS = [
  '## Scope',
  '## Data model',
  '## Routes',
  '## UI states',
  '## Security requirements',
  '## Acceptance tests',
  '## Do not',
];

const REQUIRED_FILES = [
  'SKILL.md',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  ...MODULE_FILES,
  'references/design-system-playbook.md',
  'references/premium-ui-components.md',
  'references/motion-animation-engineering.md',
  'references/industry-archetypes.md',
  'references/ecommerce-blueprint.md',
  'references/footwear-ecommerce-blueprint.md',
  'references/admin-dashboard-blueprint.md',
  'references/backend-architecture.md',
  'references/database-design.md',
  'references/authentication-and-rbac.md',
  'references/application-security.md',
  'references/security-quick-gate.md',
  'references/premium-quality-bar.md',
  'references/stack-tiers.md',
  'references/measured-layout-rules.md',
  'references/supabase-security-and-architecture.md',
  'references/payment-integration.md',
  'references/seo-and-content.md',
  'references/accessibility-and-performance.md',
  'references/testing-and-quality-assurance.md',
  'references/vercel-deployment.md',
  'references/rea-and-craft-anything-workflow.md',
  'references/acceptance-criteria.md',
  'templates/project-brief.md',
  'templates/brief.schema.json',
  'templates/brief.example.json',
  'templates/design-system-template.md',
  'templates/database-schema-template.md',
  'templates/admin-permissions-template.md',
  'templates/security-checklist.md',
  'templates/qa-checklist.md',
  'templates/env.example.template',
  'scripts/validate-skill.mjs',
  'scripts/scaffold.mjs',
  'scripts/test-scaffold.mjs',
  'examples/shoe-ecommerce-example.md',
  'examples/saas-platform-example.md',
  'examples/restaurant-website-example.md',
  'examples/marketplace-example.md',
];

const MIN_SIZE = 200;
const MAX_SIZE = 400 * 1024;
const SIZE_EXEMPT = new Set(['LICENSE', 'CHANGELOG.md', 'templates/env.example.template']);

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  'name',
  'description',
  'license',
  'compatibility',
  'metadata',
  'allowed-tools',
  'version',
  'keywords',
  'author',
  'homepage',
  'repository',
]);

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DESCRIPTION_MAX = 1024;
const COMPATIBILITY_MAX = 500;
const SKILL_MD_MAX_LINES = 250;

/* ------------------------------------------------------------------ */
/* File walking — dotfiles included                                     */
/* ------------------------------------------------------------------ */

const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage']);

/** Walk every file, INCLUDING dotfiles and dot-directories (except .git). */
function walk(dir, base = dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, base, out);
    } else if (entry.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out;
}

const allFiles = walk(ROOT).sort();
const markdownFiles = allFiles.filter((f) => f.endsWith('.md'));

function abs(rel) {
  return path.join(ROOT, rel);
}

function readText(rel) {
  try {
    return fs.readFileSync(abs(rel), 'utf8');
  } catch {
    return null;
  }
}

/** True when the file looks binary (contains a NUL byte). */
function isBinary(rel) {
  try {
    const buf = fs.readFileSync(abs(rel));
    const probe = buf.subarray(0, Math.min(buf.length, 4096));
    return probe.includes(0);
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 1. Structure                                                        */
/* ------------------------------------------------------------------ */

for (const dir of REQUIRED_DIRS) {
  const p = abs(dir);
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
    const count = fs.readdirSync(p).filter((f) => fs.statSync(path.join(p, f)).isFile()).length;
    if (count === 0) fail(`dir:${dir}`, `Directory "${dir}/" is empty.`);
    else pass(`dir:${dir}`, `Directory "${dir}/" exists (${count} files).`);
  } else {
    fail(`dir:${dir}`, `Directory "${dir}/" is missing.`);
  }
}

for (const rel of REQUIRED_FILES) {
  const p = abs(rel);
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
    fail(`file:${rel}`, `"${rel}" is missing.`);
    continue;
  }
  const size = fs.statSync(p).size;
  if (size === 0) {
    fail(`file:${rel}`, `"${rel}" is empty.`);
  } else if (size < MIN_SIZE && !SIZE_EXEMPT.has(rel)) {
    warn(`file:${rel}`, `"${rel}" is only ${size} bytes — suspiciously thin.`);
  } else if (size > MAX_SIZE) {
    fail(`file:${rel}`, `"${rel}" is ${size} bytes — over the ${MAX_SIZE} byte limit.`);
  } else {
    pass(`file:${rel}`, `"${rel}" present (${size} bytes).`);
  }
}

/* ------------------------------------------------------------------ */
/* 2. Hygiene: binary, CRLF, BOM                                       */
/* ------------------------------------------------------------------ */

for (const rel of allFiles) {
  if (isBinary(rel)) {
    fail(`hygiene:${rel}`, `"${rel}" looks like a binary file and should not be in the package.`);
    continue;
  }
  const text = readText(rel);
  if (text === null) continue;
  if (text.includes('\r\n')) {
    fail(`hygiene:${rel}`, `"${rel}" contains CRLF line endings; use LF.`);
  }
  if (text.charCodeAt(0) === 0xfeff) {
    fail(`hygiene:${rel}`, `"${rel}" starts with a UTF-8 BOM.`);
  }
}

/* ------------------------------------------------------------------ */
/* 3. Frontmatter — strict YAML subset                                 */
/* ------------------------------------------------------------------ */

/**
 * Parse a YAML subset that covers the Agent Skills frontmatter shape.
 *
 * Unlike a regex scrape this rejects the malformed shapes a real YAML parser
 * would reject: unterminated quotes, a nested mapping on a scalar key, tab
 * indentation, inline collections, and duplicate keys.
 */
function parseFrontmatter(text) {
  const result = { ok: false, error: null, data: {}, body: '' };

  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) {
    result.error = 'no frontmatter block found (file must start with "---")';
    return result;
  }
  const end = text.indexOf('\n---', 3);
  if (end === -1) {
    result.error = 'frontmatter block is not terminated';
    return result;
  }

  const raw = text.slice(text.indexOf('\n') + 1, end);
  result.body = text.slice(end + 4).replace(/^\r?\n/, '');

  const data = {};
  const lines = raw.split(/\r?\n/);
  let currentMapKey = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === '' || line.trim().startsWith('#')) continue;

    if (/^[ \t]/.test(line)) {
      if (!currentMapKey) {
        result.error = `line ${i + 1}: unexpected indentation`;
        return result;
      }
      if (line.includes('\t')) {
        result.error = `line ${i + 1}: tab characters are not valid YAML indentation`;
        return result;
      }
      const nested = line.trim().match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
      if (!nested) {
        result.error = `line ${i + 1}: cannot parse nested entry`;
        return result;
      }
      if (typeof data[currentMapKey] !== 'object' || data[currentMapKey] === null) {
        result.error = `line ${i + 1}: nested entry has no parent key`;
        return result;
      }
      const key = nested[1];
      if (Object.hasOwn(data[currentMapKey], key)) {
        result.error = `line ${i + 1}: duplicate key "${key}"`;
        return result;
      }
      data[currentMapKey][key] = parseScalar(nested[2], i + 1, result);
      if (result.error) return result;
      continue;
    }

    const m = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (!m) {
      result.error = `line ${i + 1}: not a valid "key: value" entry`;
      return result;
    }
    const key = m[1];
    const rest = m[2];

    if (Object.hasOwn(data, key)) {
      result.error = `line ${i + 1}: duplicate key "${key}"`;
      return result;
    }

    if (rest === '') {
      // Either an empty scalar or the start of a nested map. Look ahead.
      const next = lines.slice(i + 1).find((l) => l.trim() !== '' && !l.trim().startsWith('#'));
      if (next && /^[ \t]/.test(next)) {
        data[key] = {};
        currentMapKey = key;
      } else {
        data[key] = '';
        currentMapKey = null;
      }
      continue;
    }

    currentMapKey = null;
    const value = parseScalar(rest, i + 1, result);
    if (result.error) return result;
    data[key] = value;
  }

  result.data = data;
  result.ok = true;
  return result;
}

function parseScalar(raw, lineNo, result) {
  const value = raw.trim();

  if (value === '') return '';
  if (value === '>' || value === '|' || value === '>-' || value === '|-') return value;

  if (
    (value.startsWith('"') && !value.endsWith('"')) ||
    (value.startsWith("'") && !value.endsWith("'"))
  ) {
    result.error = `line ${lineNo}: unterminated quoted string`;
    return value;
  }
  if (value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1);
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1);

  if (value.startsWith('{') || value.startsWith('[')) {
    result.error = `line ${lineNo}: inline collections are not supported in frontmatter`;
    return value;
  }

  // A bare scalar must not itself contain a mapping.
  if (/:\s/.test(value) && !/^https?:\/\//.test(value)) {
    result.error = `line ${lineNo}: nested mappings are not allowed on a scalar key`;
    return value;
  }

  return value;
}

const skillMd = readText('SKILL.md') ?? '';
const fm = parseFrontmatter(skillMd);

if (!fm.ok) {
  fail('skill:frontmatter', `SKILL.md frontmatter is invalid — ${fm.error}.`);
} else {
  pass('skill:frontmatter', 'SKILL.md frontmatter parses as valid YAML.');

  const name = fm.data.name;
  if (typeof name !== 'string' || name.length === 0) {
    fail('skill:name', 'The "name" field is missing.');
  } else if (name.length > 64) {
    fail('skill:name', `"name" is ${name.length} chars (limit 64).`);
  } else if (!NAME_RE.test(name)) {
    fail('skill:name', '"name" must be lowercase letters, digits and single hyphens.');
  } else {
    pass('skill:name', `"name" is valid ("${name}", ${name.length}/64 chars).`);
  }

  if (typeof name === 'string' && name !== path.basename(ROOT)) {
    fail(
      'skill:name-match',
      `"name" (${name}) does not match the package folder (${path.basename(ROOT)}).`,
    );
  } else if (typeof name === 'string') {
    pass('skill:name-match', '"name" matches the package directory.');
  }

  const description = fm.data.description;
  if (typeof description !== 'string' || description.trim() === '') {
    fail('skill:description', 'The "description" field is missing.');
  } else if (description.length > DESCRIPTION_MAX) {
    fail('skill:description', `"description" is ${description.length} chars (limit ${DESCRIPTION_MAX}).`);
  } else if (description.length < 40) {
    warn(
      'skill:description',
      `"description" is only ${description.length} chars — too thin to route on.`,
    );
  } else {
    pass('skill:description', `"description" present (${description.length}/${DESCRIPTION_MAX} chars).`);
  }

  if (!fm.data.license) {
    warn('skill:license', 'The "license" field is missing.');
  } else {
    pass('skill:license', `"license" present (${fm.data.license}).`);
  }

  if (!fm.data.compatibility) {
    fail('skill:compatibility', 'The "compatibility" field is missing.');
  } else if (String(fm.data.compatibility).length > COMPATIBILITY_MAX) {
    fail(
      'skill:compatibility',
      `"compatibility" is ${String(fm.data.compatibility).length} chars (limit ${COMPATIBILITY_MAX}).`,
    );
  } else {
    pass(
      'skill:compatibility',
      `"compatibility" present (${String(fm.data.compatibility).length}/${COMPATIBILITY_MAX} chars).`,
    );
  }

  // metadata: a flat map of scalars. This check previously never executed.
  if (fm.data.metadata === undefined) {
    fail('skill:metadata', 'The "metadata" field is missing or could not be parsed.');
  } else if (typeof fm.data.metadata !== 'object' || Array.isArray(fm.data.metadata)) {
    fail('skill:metadata', '"metadata" must be a map of scalar values.');
  } else {
    const entries = Object.entries(fm.data.metadata);
    if (entries.length === 0) {
      fail('skill:metadata', '"metadata" is empty.');
    } else {
      const bad = entries.filter(([, v]) => typeof v !== 'string' && typeof v !== 'number');
      if (bad.length) {
        fail(
          'skill:metadata',
          `"metadata" values must be scalars (offending: ${bad.map(([k]) => k).join(', ')}).`,
        );
      } else {
        pass('skill:metadata', `"metadata" is a flat map of ${entries.length} scalars.`);
      }
    }
  }

  const unknown = Object.keys(fm.data).filter((k) => !ALLOWED_TOP_LEVEL_KEYS.has(k));
  if (unknown.length) {
    fail('skill:frontmatter-keys', `Unknown frontmatter key(s): ${unknown.join(', ')}.`);
  } else {
    pass('skill:frontmatter-keys', 'All frontmatter keys are recognised.');
  }

  const body = fm.body;
  if (body.trim().length < 500) {
    fail('skill:body', `SKILL.md body is only ${body.trim().length} chars — too thin to act on.`);
  } else {
    pass('skill:body', `SKILL.md body is substantive (${body.trim().length} chars).`);
  }

  const lineCount = skillMd.split(/\r?\n/).length;
  if (lineCount > SKILL_MD_MAX_LINES) {
    fail('skill:size', `SKILL.md is ${lineCount} lines (limit ${SKILL_MD_MAX_LINES}).`);
  } else {
    pass('skill:size', `SKILL.md is ${lineCount} lines (limit ${SKILL_MD_MAX_LINES}).`);
  }
}

/* ------------------------------------------------------------------ */
/* 4. Secret scan — broad, and over dotfiles too                        */
/* ------------------------------------------------------------------ */

const SECRET_PATTERNS = [
  [/\bsupabase[_-]?(?:service[_-]?role|anon)[_-]?key\s*[:=]\s*['"]?[A-Za-z0-9._-]{20,}/i, 'Supabase key'],
  [/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]{16,}/, 'Supabase sb_ key'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, 'JWT'],
  [/\bghp_[A-Za-z0-9]{30,}\b/, 'GitHub personal access token'],
  [/\bgh[opsu]_[A-Za-z0-9]{30,}\b/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{50,}\b/, 'GitHub fine-grained token'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, 'Slack token'],
  [/\bsk-ant-[A-Za-z0-9_-]{20,}\b/, 'Anthropic key'],
  [/\bsk-[A-Za-z0-9]{32,}\b/, 'OpenAI-style key'],
  [/\bAIza[A-Za-z0-9_-]{30,}\b/, 'Google API key'],
  [/\bASIA[A-Z0-9]{16}\b/, 'AWS access key id'],
  [/\bAKIA[A-Z0-9]{16}\b/, 'AWS access key id'],
  [/\brk_live_[A-Za-z0-9]{20,}\b/, 'Stripe restricted key'],
  [/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/, 'Stripe secret key'],
  [
    /(?<![A-Za-z0-9/+=])[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])/,
    'possible AWS secret access key',
  ],
  [
    /-----BEGIN (?:RSA |EC |DSA |PGP |ENCRYPTED |OPENSSH )?PRIVATE KEY(?: BLOCK)?-----/,
    'private key block',
  ],
  [
    /\b(?:api[_-]?key|secret[_-]?key|access[_-]?token|password)\s*[:=]\s*['"][A-Za-z0-9/+_\-]{24,}['"]/i,
    'hardcoded credential',
  ],
];

/**
 * Values that are obviously placeholders rather than live credentials.
 * A template that says `SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here`
 * must not trip the scanner.
 */
const PLACEHOLDER_VALUE_PREFIXES = [
  'your',
  'your_',
  'your-',
  'xxx',
  'change',
  'changeme',
  'redacted',
  'placeholder',
  'example',
  'example_',
  'example-',
  'dummy',
  'fake',
  'test',
  'insert',
  'replace',
  '<',
  '{{',
];

function looksLikePlaceholderValue(value) {
  const v = value.trim().replace(/^['"]|['"]$/g, '').toLowerCase();
  if (v === '') return true;
  return PLACEHOLDER_VALUE_PREFIXES.some((prefix) => v.startsWith(prefix));
}

for (const rel of allFiles) {
  if (isBinary(rel)) continue;
  const text = readText(rel);
  if (!text) continue;

  for (const [pattern, label] of SECRET_PATTERNS) {
    const match = pattern.exec(text);
    if (!match) continue;
    // Skip when the matched value is an obvious placeholder.
    const tail = text.slice(match.index, match.index + match[0].length + 80);
    const valueAfterEquals = tail.match(/=\s*['"]?([A-Za-z0-9/+_\-.]+)/);
    if (valueAfterEquals && looksLikePlaceholderValue(valueAfterEquals[1])) continue;
    fail('secret:scan', `Possible ${label} in "${rel}" (near: ${match[0].slice(0, 24)}…).`);
  }
}

if (!failures.some((f) => f.id === 'secret:scan')) {
  pass('secret:scan', `No credential-shaped strings found in ${allFiles.length} files.`);
}

/* ------------------------------------------------------------------ */
/* 5. No committed environment files                                    */
/* ------------------------------------------------------------------ */

// A committed `.env.example` is a sanitised template with placeholder values
// and is expected in a project. Any other environment file is a failure.
const envFiles = allFiles.filter(
  (f) => /(^|\/)\.env(\.|$)/i.test(f) && !/\.example$/i.test(f),
);
if (envFiles.length) {
  fail('secret:env', `Environment file(s) must not be in the package: ${envFiles.join(', ')}.`);
} else {
  pass('secret:env', 'No .env files in the package.');
}

/* ------------------------------------------------------------------ */
/* 6. Placeholder scan — every text file, broader patterns             */
/* ------------------------------------------------------------------ */

const PLACEHOLDER_PATTERNS = [
  [/\bTODO\b/i, 'TODO'],
  [/\bFIXME\b/i, 'FIXME'],
  [/\bTBD\b/i, 'TBD'],
  [/\bXXX\b/i, 'XXX'],
  [/\bREPLACE_ME\b/i, 'REPLACE_ME'],
  [/\bCHANGEME\b/i, 'CHANGEME'],
  [/<your[-_][a-z-]+>/i, '<your-...>'],
  [/\blorem ipsum\b/i, 'lorem ipsum'],
  [/\[\s*insert[^\]]*\]/i, '[insert ...]'],
  [/\{\{\s*[A-Z_]{3,}\s*\}\}/, '{{ PLACEHOLDER }}'],
];

const ALLOW_MARKER = 'skill-allow-placeholder';
const MAX_ALLOW_MARKERS = 5;

let placeholderHits = 0;
let markerCount = 0;

for (const rel of allFiles) {
  if (isBinary(rel)) continue;
  if (rel === 'scripts/validate-skill.mjs') continue;
  const text = readText(rel);
  if (!text) continue;

  const lines = text.split(/\r?\n/);
  markerCount += lines.filter((l) => l.includes(ALLOW_MARKER)).length;

  lines.forEach((line, index) => {
    if (line.includes(ALLOW_MARKER)) return;
    // A line that *defines the rule* ("no TODO markers in shipped code") is
    // documentation, not an unfinished marker.
    if (/\b(?:no|without|never|avoid|zero|don'?t|do not)\b[^\n]*\b(?:TODO|FIXME|TBD|XXX)\b/i.test(line)) {
      return;
    }
    for (const [pattern, label] of PLACEHOLDER_PATTERNS) {
      if (pattern.test(line)) {
        placeholderHits++;
        fail('placeholder:scan', `"${rel}:${index + 1}" contains a ${label} marker.`);
        return;
      }
    }
  });
}

if (placeholderHits === 0) {
  pass('placeholder:scan', `No unfilled placeholder markers in ${allFiles.length} files.`);
}
if (markerCount > MAX_ALLOW_MARKERS) {
  fail(
    'placeholder:allow-marker',
    `"${ALLOW_MARKER}" is used ${markerCount} times (limit ${MAX_ALLOW_MARKERS}).`,
  );
} else if (markerCount > 0) {
  pass(
    'placeholder:allow-marker',
    `"${ALLOW_MARKER}" used ${markerCount} time(s), within the limit.`,
  );
}

/* ------------------------------------------------------------------ */
/* 7. Internal reference integrity — files, anchors, root targets      */
/* ------------------------------------------------------------------ */

/** GitHub-style heading slug. */
function slugify(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-');
}

function headingAnchors(md) {
  const anchors = new Set();
  let inFence = false;
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (m) anchors.add(slugify(m[2]));
  }
  return anchors;
}

const anchorCache = new Map();
function anchorsOf(rel) {
  if (!anchorCache.has(rel)) {
    const text = readText(rel);
    anchorCache.set(rel, text ? headingAnchors(text) : new Set());
  }
  return anchorCache.get(rel);
}

let brokenRefs = 0;
let checkedRefs = 0;
let checkedAnchors = 0;

const LINK_RE = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const REF_DEF_RE = /^\s*\[[^\]]+\]:\s*(\S+)\s*$/gm;
const BACKTICK_PATH_RE = /`((?:references|templates|examples)\/[A-Za-z0-9._/-]+)`/g;

/**
 * A markdown link target is only a *file* reference when it looks like one:
 * it has a path separator or a document extension, or it is a bare anchor.
 * Anything else (a CSS property list, a prose term) is not a reference.
 */
function looksLikePath(target) {
  return target.includes('/') || /\.(md|mdx|txt|json|ya?ml|ts|tsx|js|mjs|cjs|svg|png|jpg|zip)$/i.test(target);
}

for (const rel of markdownFiles) {
  const text = readText(rel);
  if (!text) continue;
  const dir = path.dirname(rel) === '.' ? '' : path.dirname(rel);

  const targets = [];
  for (const m of text.matchAll(LINK_RE)) targets.push({ raw: m[1], rootRelative: false });
  for (const m of text.matchAll(REF_DEF_RE)) targets.push({ raw: m[1], rootRelative: false });
  // Backticked package paths are always written from the package root.
  for (const m of text.matchAll(BACKTICK_PATH_RE)) {
    targets.push({ raw: m[1], rootRelative: true });
  }

  for (const { raw, rootRelative } of targets) {
    if (/^(https?:|mailto:|tel:|data:)/i.test(raw)) continue;

    if (raw.startsWith('#')) {
      checkedAnchors++;
      const anchor = decodeURIComponent(raw.slice(1)).toLowerCase();
      if (!anchorsOf(rel).has(anchor)) {
        brokenRefs++;
        fail('refs:integrity', `"${rel}" links to #${anchor} which does not exist in that file.`);
      }
      continue;
    }

    const [targetPath, fragment] = raw.split('#');
    const decoded = decodeURIComponent(targetPath);
    if (!rootRelative && !looksLikePath(decoded)) continue;
    const inRoot = rootRelative
      ? path.posix.normalize(decoded)
      : decoded.startsWith('/')
        ? decoded.slice(1)
        : path.posix.normalize(path.posix.join(dir, decoded));

    if (inRoot.startsWith('..')) continue;

    checkedRefs++;
    if (!fs.existsSync(abs(inRoot))) {
      brokenRefs++;
      fail('refs:integrity', `"${rel}" references "${decoded}" which does not exist.`);
      continue;
    }

    if (fragment) {
      checkedAnchors++;
      const anchor = decodeURIComponent(fragment).toLowerCase();
      if (inRoot.endsWith('.md') && !anchorsOf(inRoot).has(anchor)) {
        brokenRefs++;
        fail(
          'refs:integrity',
          `"${rel}" links to "${decoded}#${anchor}" but that heading does not exist.`,
        );
      }
    }
  }
}

if (brokenRefs === 0) {
  pass(
    'refs:integrity',
    `All ${checkedRefs} internal file references and ${checkedAnchors} anchors resolve.`,
  );
}

/* ------------------------------------------------------------------ */
/* 8. Orphan references — every doc must be routed from SKILL.md        */
/* ------------------------------------------------------------------ */

const orphans = [];
for (const dir of ['references', 'templates', 'examples']) {
  for (const rel of allFiles) {
    if (!rel.startsWith(`${dir}/`)) continue;
    if (rel.endsWith('.md') && !skillMd.includes(rel)) orphans.push(rel);
  }
}
if (orphans.length) {
  fail(
    'refs:orphans',
    `${orphans.length} document(s) are not routed from SKILL.md: ${orphans.join(', ')}.`,
  );
} else {
  pass('refs:orphans', 'Every reference, template and example is routed from SKILL.md.');
}

/* ------------------------------------------------------------------ */
/* 9. Coverage — semantic, and a failure is a failure                  */
/* ------------------------------------------------------------------ */

/**
 * Each coverage check requires a number of DISTINCT, MEANINGFULLY NAMED
 * entries. A file of mechanically-shaped stubs cannot satisfy them.
 */
const COVERAGE = [
  {
    file: 'references/industry-archetypes.md',
    min: 20,
    label: 'industry archetypes',
    collect: (md) => {
      const names = new Set();
      for (const line of md.split(/\r?\n/)) {
        const m = line.match(/^###\s+\d+\.\s+(.+?)\s*$/);
        if (m) names.add(slugify(m[1]));
      }
      return names;
    },
  },
  {
    file: 'references/ecommerce-blueprint.md',
    min: 24,
    label: 'commerce page routes',
    collect: (md) => {
      const routes = new Set();
      // The page inventory is a pipe table: | # | Name | `/route` | ... |
      for (const line of md.split(/\r?\n/)) {
        const m = line.match(/^\|[^|]*\|[^|]*\|\s*`(\/[^`]+)`/);
        if (m) routes.add(m[1]);
      }
      return routes;
    },
  },
  {
    file: 'references/admin-dashboard-blueprint.md',
    min: 12,
    label: 'admin modules',
    collect: (md) => {
      const names = new Set();
      for (const line of md.split(/\r?\n/)) {
        const m = line.match(/^###\s+7\.(\d+)\s+(.+?)\s*$/);
        if (m) names.add(`${m[1]}:${slugify(m[2])}`);
      }
      return names;
    },
  },
  {
    file: 'references/premium-ui-components.md',
    min: 33,
    label: 'component specifications',
    collect: (md) => {
      const names = new Set();
      for (const line of md.split(/\r?\n/)) {
        const m = line.match(/^###\s+2\.(\d+)\s+(.+?)\s*$/);
        if (m) names.add(`${m[1]}:${slugify(m[2])}`);
      }
      return names;
    },
  },
  {
    file: 'references/application-security.md',
    min: 17,
    label: 'ASVS chapters',
    collect: (md) => {
      const chapters = new Set();
      for (const line of md.split(/\r?\n/)) {
        const m = line.match(/^\|\s*(V\d{1,2})\s*\|/);
        if (m) chapters.add(m[1]);
      }
      return chapters;
    },
  },
  {
    file: 'references/testing-and-quality-assurance.md',
    min: 6,
    label: 'responsive viewports',
    collect: (md) => {
      const widths = new Set();
      for (const m of md.matchAll(/\b(360|390|768|1024|1440|1920)\s*px/g)) widths.add(m[1]);
      return widths;
    },
  },
];

for (const check of COVERAGE) {
  const text = readText(check.file);
  if (!text) {
    fail(`coverage:${check.file}`, `"${check.file}" is missing, so coverage cannot be checked.`);
    continue;
  }
  const found = check.collect(text);
  if (found.size < check.min) {
    fail(
      `coverage:${check.file}`,
      `"${check.file}" has ${found.size} distinct ${check.label}; ${check.min} are required.`,
    );
  } else {
    pass(`coverage:${check.file}`, `${found.size} distinct ${check.label} (needs ${check.min}).`);
  }
}

/* ------------------------------------------------------------------ */
/* 10. Cross-document consistency — one vocabulary for the schema      */
/* ------------------------------------------------------------------ */

const SCHEMA_TERMS = [
  {
    term: 'inventory_levels',
    canonical: 'inventory',
    files: ['references/ecommerce-blueprint.md', 'references/admin-dashboard-blueprint.md'],
  },
  {
    term: 'stock_movements',
    canonical: 'inventory_movements',
    files: ['references/ecommerce-blueprint.md', 'references/admin-dashboard-blueprint.md'],
  },
];

for (const item of SCHEMA_TERMS) {
  const offenders = [];
  for (const rel of item.files) {
    const text = readText(rel);
    if (!text) continue;
    // Ignore occurrences inside the canonical-vocabulary note itself.
    const withoutNote = text.replace(
      /### 1\.0 Canonical vocabulary[\s\S]*?this table wins\./,
      '',
    );
    if (withoutNote.includes(item.term)) offenders.push(rel);
  }
  if (offenders.length) {
    fail(
      `schema:vocabulary:${item.term}`,
      `"${item.term}" still appears in ${offenders.join(', ')}; the canonical name is "${item.canonical}".`,
    );
  } else {
    pass(
      `schema:vocabulary:${item.term}`,
      `No stale "${item.term}" references; the canonical name is "${item.canonical}".`,
    );
  }
}

/* ------------------------------------------------------------------ */
/* 11. Obsolete API check                                              */
/* ------------------------------------------------------------------ */

const OBSOLETE = [
  [/\bnpx next lint\b/, '`next lint` was removed in Next.js 16 — use `npx eslint .`'],
  [/\bnext lint\b/, '`next lint` was removed in Next.js 16 — use `npx eslint .`'],
];

let obsoleteHits = 0;
for (const rel of markdownFiles) {
  const text = readText(rel);
  if (!text) continue;
  for (const [pattern, message] of OBSOLETE) {
    // A line that says the API was removed is documentation, not usage.
    const offending = text
      .split(/\r?\n/)
      .filter((line) => pattern.test(line) && !/\b(removed|deprecated|not |instead of)\b/i.test(line));
    if (offending.length) {
      obsoleteHits++;
      fail('api:obsolete', `"${rel}" uses ${message}.`);
    }
  }
}
if (obsoleteHits === 0) {
  pass('api:obsolete', 'No removed framework APIs referenced.');
}

/* ------------------------------------------------------------------ */
/* 12. Module references — the twenty e-commerce modules               */
/* ------------------------------------------------------------------ */

for (const rel of MODULE_FILES) {
  const text = readText(rel);
  if (!text) {
    fail(`modules:${rel}`, `"${rel}" is missing.`);
    continue;
  }
  const headings = [...text.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]);
  const positions = [];
  let missing = null;
  for (const required of MODULE_HEADINGS) {
    const name = required.slice(3);
    const index = headings.findIndex((h) => h === name || h.startsWith(name));
    if (index === -1) {
      missing = name;
      break;
    }
    positions.push(index);
  }
  if (missing) {
    fail(`modules:${rel}`, `"${rel}" is missing the section "${missing}".`);
    continue;
  }
  const ordered = positions.every((p, i) => i === 0 || p > positions[i - 1]);
  if (!ordered) {
    fail(`modules:${rel}`, `"${rel}" does not present its seven sections in the expected order.`);
    continue;
  }
  if (text.length < 1500) {
    warn(`modules:${rel}`, `"${rel}" is only ${text.length} characters — too thin to specify a module.`);
  } else {
    pass(`modules:${rel}`, `"${rel}" carries all seven sections (${text.length} characters).`);
  }
}

/* ------------------------------------------------------------------ */
/* 13. Security quick gate — every check must be actionable             */
/* ------------------------------------------------------------------ */

const gateText = readText('references/security-quick-gate.md');

if (!gateText) {
  fail('gate:presence', 'references/security-quick-gate.md is missing.');
} else {
  // Split the document into per-check sections.
  const gateSections = new Map();
  let currentId = null;
  for (const line of gateText.split(/\r?\n/)) {
    const m = line.match(/^###\s+(B\d{2}|G\d{2})\b/);
    if (m) {
      currentId = m[1];
      gateSections.set(currentId, []);
      continue;
    }
    if (currentId) gateSections.get(currentId).push(line);
  }

  const baselineIds = Array.from({ length: 27 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`);
  const missingBaseline = baselineIds.filter((id) => !gateSections.has(id));
  if (missingBaseline.length) {
    fail('gate:baseline', `the quick gate is missing ${missingBaseline.length} baseline check(s): ${missingBaseline.join(', ')}.`);
  } else {
    pass('gate:baseline', `the quick gate carries all ${baselineIds.length} baseline checks.`);
  }

  // Every gap area from the owner's list must be represented.
  const GAP_TOPICS = [
    ['business logic', 'business logic abuse'],
    ['coupon stacking', 'coupon stacking or replay'],
    ['race', 'a stock race condition'],
    ['fractional', 'negative or fractional quantities'],
    ['refund', 'refund abuse'],
    ['gift', 'gift-card abuse'],
    ['card testing', 'card testing'],
    ['proof-of-work', 'proof-of-work'],
    ['captcha', 'a captcha'],
    ['single-use', 'single-use reset tokens'],
    ['enumeration', 'no user enumeration'],
    ['host header', 'host-header injection'],
    ['email verification', 'email verification'],
    ['breached', 'a breached-password check'],
    ['mfa', 'multi-factor authentication for staff'],
    ['session rotation', 'session rotation'],
    ['mass assignment', 'mass assignment'],
    ['deny by default', 'deny by default'],
    ['nosql', 'nosql injection'],
    ['command injection', 'os command injection'],
    ['header injection', 'header and email injection'],
    ['path traversal', 'path traversal'],
    ['open redirect', 'open redirect'],
    ['xxe', 'unsafe deserialization and xxe'],
    ['frame-ancestors', 'frame-ancestors'],
    ['nonce', 'a strict csp with nonces'],
    ['nosniff', 'nosniff'],
    ['referrer-policy', 'referrer-policy'],
    ['permissions-policy', 'permissions-policy'],
    ['third-party scripts', 'third-party script risk'],
    ['sri', 'subresource integrity'],
    ['script monitoring', 'third-party script change monitoring'],
    ['hosted fields', 'pci scope reduction'],
    ['card data', 'card data never touching the server'],
    ['lockfile', 'a committed lockfile'],
    ['audit', 'an audit step in the pipeline'],
    ['pinned', 'pinned github actions'],
    ['install script', 'an install-script policy'],
    ['sbom', 'an sbom'],
    ['per-environment', 'per-environment keys'],
    ['least-privilege', 'least-privilege credentials'],
    ['rotation', 'a rotation procedure'],
    ['service-role', 'service-role keys never in client code'],
    ['export and deletion', 'data export and deletion'],
    ['retention', 'retention rules'],
    ['minimisation', 'pii minimisation'],
    ['encryption at rest', 'encryption at rest'],
    ['pii', 'no secrets or pii in logs'],
    ['signature', 'a webhook signature check'],
    ['timestamp tolerance', 'timestamp tolerance'],
    ['replay', 'replay protection'],
    ['idempotency key', 'idempotency keys'],
    ['out-of-order', 'out-of-order handling'],
    ['admin app', 'a separate admin application'],
    ['network restriction', 'an ip allowlist or vpn'],
    ['audit log', 'a full audit log'],
    ['default credentials', 'no default credentials in production'],
    ['spf', 'spf'],
    ['dkim', 'dkim'],
    ['dmarc', 'dmarc'],
    ['hsts', 'hsts'],
    ['takeover', 'a subdomain takeover review'],
    ['certificate', 'certificate renewal'],
    ['request size', 'request size limits'],
    ['pagination', 'pagination caps'],
    ['redos', 'a redos review'],
    ['timeouts', 'timeouts'],
    ['outside the web root', 'uploads stored outside the web root'],
    ['sniffing', 'content sniffing defence'],
    ['exif', 'exif stripping'],
    ['malware', 'a malware scanning hook'],
    ['runbook', 'an incident runbook'],
    ['restore drill', 'a backup restore drill'],
    ['rpo', 'a stated rpo'],
    ['rto', 'a stated rto'],
    ['material is data', 'agent safety for this skill itself'],
  ];

  const lowerGate = gateText.toLowerCase();
  const missingTopics = GAP_TOPICS.filter(([needle]) => !lowerGate.includes(needle)).map(([, label]) => label);
  if (missingTopics.length) {
    fail('gate:gaps', `the quick gate does not cover: ${missingTopics.join(', ')}.`);
  } else {
    pass('gate:gaps', `the quick gate covers all ${GAP_TOPICS.length} gap topics.`);
  }

  // Each check must state a severity, a test method and the evidence to record.
  const incomplete = [];
  for (const [id, lines] of gateSections) {
    const body = lines.join('\n').toLowerCase();
    const hasSeverity = /severity\s*:/.test(body);
    const hasTest = /how to test\s*:/.test(body);
    const hasEvidence = /evidence to record\s*:/.test(body);
    const hasAsvs = /asvs\s*:/.test(body);
    if (!(hasSeverity && hasTest && hasEvidence && hasAsvs)) {
      const missingParts = [
        !hasSeverity && 'severity',
        !hasTest && 'a test method',
        !hasEvidence && 'the evidence to record',
        !hasAsvs && 'the ASVS mapping',
      ].filter(Boolean);
      incomplete.push(`${id} (missing ${missingParts.join(', ')})`);
    }
  }
  if (incomplete.length) {
    fail('gate:actionable', `${incomplete.length} check(s) are not actionable: ${incomplete.slice(0, 12).join('; ')}.`);
  } else {
    pass('gate:actionable', `all ${gateSections.size} checks state a severity, a test method, the evidence and the ASVS mapping.`);
  }

  // The ASVS mapping table must list every check exactly once. Only the rows of
  // that table count — the check index above it repeats the same identifiers.
  const asvsSection = gateText.split(/^##\s+/m).find((part) => /^ASVS mapping/i.test(part)) ?? '';
  const mappingRows = [...asvsSection.matchAll(/^\|\s*\*{0,2}(B\d{2}|G\d{2})\b[^|]*\|/gm)].map((m) => m[1]);
  const mappingSet = new Set(mappingRows);
  const unmapped = [...gateSections.keys()].filter((id) => !mappingSet.has(id));
  const duplicates = mappingRows.filter((id, i) => mappingRows.indexOf(id) !== i);
  if (unmapped.length) {
    fail('gate:asvs-map', `${unmapped.length} check(s) are missing from the ASVS mapping table: ${unmapped.slice(0, 12).join(', ')}.`);
  } else if (duplicates.length) {
    fail('gate:asvs-map', `the ASVS mapping table lists a check more than once: ${[...new Set(duplicates)].join(', ')}.`);
  } else {
    pass('gate:asvs-map', `the ASVS mapping table lists all ${mappingSet.size} checks exactly once.`);
  }

  if (/This report is a review, not a guarantee of security\./.test(gateText)) {
    pass('gate:closing-statement', 'the quick gate ends with the required review-not-guarantee statement.');
  } else {
    fail('gate:closing-statement', 'the quick gate must end with: "This report is a review, not a guarantee of security."');
  }
}

/* ------------------------------------------------------------------ */
/* 14. Repository-wide checks — screenshots, Bengali, pinned versions  */
/* ------------------------------------------------------------------ */

/** Walk up from the package to find the repository root. */
function findRepoRoot(start) {
  let dir = start;
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

/** The files git tracks, or null when this is not a git checkout. */
function gitTrackedFiles(repoRoot) {
  try {
    const out = execFileSync('git', ['-C', repoRoot, 'ls-files'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    return out.split(/\r?\n/).filter(Boolean);
  } catch {
    return null;
  }
}

const repoRoot = findRepoRoot(ROOT);
const trackedFiles = repoRoot ? gitTrackedFiles(repoRoot) : null;

/**
 * Raster images that are permitted in the repository: the generated motion
 * assets, and the social preview image, which is drawn from code and contains
 * no screenshot of anything. Everything else that looks like a screenshot of a
 * user interface is a failure — a public repository should not carry pictures
 * of a site.
 */
const ALLOWED_RASTER = [/^docs\/media\/motion\//, /^docs\/media\/social-preview\.png$/];

if (trackedFiles) {
  const offenders = trackedFiles.filter((rel) => {
    if (!/\.(png|jpe?g|webp)$/i.test(rel)) return false;
    return !ALLOWED_RASTER.some((pattern) => pattern.test(rel));
  });
  if (offenders.length) {
    fail('repo:screenshots', `${offenders.length} raster image(s) are committed that look like interface screenshots: ${offenders.slice(0, 12).join(', ')}.`);
  } else {
    pass('repo:screenshots', 'No interface screenshots are committed; only generated brand and motion assets remain.');
  }

  // Bengali is allowed only under docs/bn/. The taka sign (U+09F3) is excluded:
  // it is a currency symbol, not Bengali prose, and a store that prices in BDT
  // needs it. Bengali letters, marks and digits are all flagged.
  const bengali = /[\u0980-\u09F2\u09F4-\u09FF]/;
  const bengaliOffenders = [];
  for (const rel of trackedFiles) {
    if (rel.startsWith('docs/bn/')) continue;
    const full = path.join(repoRoot, rel);
    let text;
    try {
      const buf = fs.readFileSync(full);
      if (buf.subarray(0, Math.min(buf.length, 4096)).includes(0)) continue;
      text = buf.toString('utf8');
    } catch {
      continue;
    }
    if (bengali.test(text)) bengaliOffenders.push(rel);
  }
  if (bengaliOffenders.length) {
    fail('repo:bengali', `Bengali text appears outside docs/bn/ in: ${bengaliOffenders.slice(0, 12).join(', ')}.`);
  } else {
    pass('repo:bengali', 'Bengali text appears only under docs/bn/.');
  }
} else {
  pass('repo:skip', 'Not a git checkout — the repository-wide checks were skipped.');
}

/**
 * Prose must not prescribe a framework version. A version literal in a
 * document goes stale the day the framework ships a release; the skill tells
 * the agent to resolve the current stable version instead.
 */
const FRAMEWORK_NAME =
  '(?:Next\\.?js|React(?:-dom)?|Tailwind(?:\\s*CSS)?|TypeScript|Zod|Vitest|ESLint|PostgreSQL|Supabase|Node\\.?js)';

const VERSION_RULES = [
  {
    label: 'a stale Next.js major',
    pattern: new RegExp(`\\bNext\\.?js\\s+(?:v)?(\\d{1,2})(?!\\d)`, 'gi'),
    stale: (m) => Number(m[1]) < 16,
  },
  {
    label: 'a framework named with a minor version',
    pattern: new RegExp(`\\b${FRAMEWORK_NAME}\\s+(?:v)?\\d+\\.\\d+(?:\\.\\d+)?`, 'gi'),
    stale: () => true,
  },
  {
    label: 'a dependency pinned to a minor version',
    pattern: /\b(?:next|react|react-dom|tailwindcss|zod|typescript|vitest|eslint)@\d+\.\d+/gi,
    stale: () => true,
  },
  {
    label: 'a prescribed stack naming a framework version',
    pattern: new RegExp(`^.*\\bstack\\b.*\\b${FRAMEWORK_NAME}\\s+(?:v)?\\d.*$`, 'gim'),
    stale: () => true,
  },
];

const markdownSources = trackedFiles
  ? trackedFiles.filter((rel) => rel.endsWith('.md'))
  : markdownFiles.map((rel) => rel);

const versionOffenders = [];
for (const rel of markdownSources) {
  const full = repoRoot ? path.join(repoRoot, rel) : abs(rel);
  let text;
  try {
    text = fs.readFileSync(full, 'utf8');
  } catch {
    continue;
  }
  for (const rule of VERSION_RULES) {
    rule.pattern.lastIndex = 0;
    for (const m of text.matchAll(rule.pattern)) {
      if (!rule.stale(m)) continue;
      const line = text.slice(0, m.index).split(/\r?\n/).length;
      // A sentence that explains the rule, or records history, is documentation.
      const context = text.split(/\r?\n/)[line - 1] ?? '';
      const mentionsNextTwice = (context.match(/\bNext\.?js\b/gi) ?? []).length > 1;
      if (
        mentionsNextTwice ||
        /\b(removed|deprecated|was |were |no longer|goes stale|stale|instead of|rather than|latest|verify with|pins|pinning|hardcod|is wrong|rot)\b/i.test(context)
      ) {
        continue;
      }
      versionOffenders.push(`${rel}:${line} (${rule.label})`);
    }
  }
}
if (versionOffenders.length) {
  fail('repo:pinned-versions', `${versionOffenders.length} hard-coded framework version(s) in prose: ${versionOffenders.slice(0, 12).join(', ')}.`);
} else {
  pass('repo:pinned-versions', 'No document prescribes a framework version.');
}

/* ------------------------------------------------------------------ */
/* Row-level security: every write policy states both sides           */
/* ------------------------------------------------------------------ */

/**
 * A policy that permits a write has two sides. The USING clause decides
 * which rows the caller can see; the WITH CHECK clause decides which
 * resulting rows the caller may write. A policy that states only USING
 * leaves the write side unstated, and PostgreSQL's own catalogue reports
 * such a policy with a NULL WITH CHECK. Every committed policy migration
 * must state both sides.
 */
const policyFiles = (trackedFiles ?? []).filter((rel) => rel.endsWith('.sql'));
const policyOffenders = [];

for (const rel of policyFiles) {
  const full = repoRoot ? path.join(repoRoot, rel) : path.join(ROOT, rel);
  let sql;
  try {
    sql = fs.readFileSync(full, 'utf8');
  } catch {
    continue;
  }
  if (!/create\s+policy/i.test(sql)) continue;
  for (const policy of policiesMissingWithCheck(sql)) {
    policyOffenders.push(`${rel}: ${describePolicy(policy)}`);
  }
}

if (policyOffenders.length) {
  fail(
    'repo:rls-with-check',
    `${policyOffenders.length} write polic(y|ies) state no WITH CHECK clause: ${policyOffenders
      .slice(0, 10)
      .join(', ')}${policyOffenders.length > 10 ? ', …' : ''}`,
  );
} else {
  pass(
    'repo:rls-with-check',
    `every write policy in ${policyFiles.length} committed SQL file(s) states a WITH CHECK clause.`,
  );
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

if (JSON_MODE) {
  console.log(
    JSON.stringify(
      {
        ok: failures.length === 0,
        passed: passes.length,
        warnings: warnings.length,
        failed: failures.length,
        results: [...passes, ...warnings, ...failures],
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `${C.PASS}${passes.length} passed${C.OFF}  ${C.WARN}${warnings.length} warning(s)${C.OFF}  ${C.FAIL}${failures.length} failure(s)${C.OFF}`,
  );
  console.log(failures.length === 0 ? 'Skill package is valid.' : 'Skill package has defects.');
}

process.exit(failures.length === 0 ? 0 : 1);
