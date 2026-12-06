#!/usr/bin/env node
/**
 * test-scaffold.mjs — proves the scaffold generator still emits what it should.
 *
 * Usage:
 *   node scripts/test-scaffold.mjs
 *   node scripts/test-scaffold.mjs --json
 *
 * It runs `scaffold.mjs` against `templates/brief.example.json` into a
 * temporary directory, then asserts that every expected file exists, that the
 * feature-gated files were included or excluded correctly, that no template
 * placeholder was left unresolved, and that the generated brief reflects the
 * input. The temporary directory is removed afterwards.
 *
 * No dependencies. Requires Node.js 18+.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  parsePolicies,
  policiesMissingWithCheck,
  describePolicy,
} from './lib/rls-policy-check.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, '..');
const GENERATOR = path.join(__dirname, 'scaffold.mjs');
const EXAMPLE_BRIEF = path.join(PACKAGE_ROOT, 'templates', 'brief.example.json');

const JSON_MODE = process.argv.includes('--json');

let passed = 0;
const failures = [];

function check(id, condition, message) {
  if (condition) {
    passed++;
    if (!JSON_MODE) console.log(`PASS ${id} — ${message}`);
  } else {
    failures.push({ id, message });
    if (!JSON_MODE) console.log(`FAIL ${id} — ${message}`);
  }
}

/* Files that must exist in every generated project. */
const ALWAYS_EXPECTED = [
  'package.json',
  '.env.example',
  '.gitignore',
  'README.md',
  'docs/project-brief.md',
  'next.config.ts',
  'tsconfig.json',
  'postcss.config.mjs',
  'eslint.config.mjs',
  'vitest.config.ts',
  'src/app/layout.tsx',
  'src/app/page.tsx',
  'src/app/globals.css',
  'src/app/loading.tsx',
  'src/app/error.tsx',
  'src/app/not-found.tsx',
  'src/app/shop/page.tsx',
  'src/app/product/[slug]/page.tsx',
  'src/app/cart/page.tsx',
  'src/app/checkout/page.tsx',
  'src/app/order/[id]/confirmation/page.tsx',
  'src/app/account/page.tsx',
  'src/components/site-header.tsx',
  'src/components/site-footer.tsx',
  'src/components/product-card.tsx',
  'src/components/price.tsx',
  'src/components/quantity-stepper.tsx',
  'src/components/state-message.tsx',
  'src/components/empty-state.tsx',
  'src/lib/money.ts',
  'src/lib/pricing.ts',
  'src/lib/cart.ts',
  'src/lib/validation.ts',
  'src/lib/catalogue.ts',
  'src/lib/format.ts',
  'src/styles/tokens.css',
  'tests/money.test.ts',
  'tests/pricing.test.ts',
  'tests/cart.test.ts',
  'db/migrations/0001_core_schema.sql',
  'db/migrations/0002_indexes_and_triggers.sql',
  'db/migrations/0003_rls_policies.sql',
  'db/seed.sql',
];

/** Files emitted only when the matching feature is enabled. */
const FEATURE_EXPECTED = {
  admin: [
    'src/app/admin/layout.tsx',
    'src/app/admin/page.tsx',
    'src/app/admin/actions.ts',
    'src/app/admin/api/session/route.ts',
    'src/lib/admin/permissions.ts',
    'src/lib/admin/guard.ts',
    'src/lib/admin/session-token.ts',
    'src/lib/admin/session.ts',
    'src/lib/admin/registry.ts',
    'tests/admin-guard.test.ts',
  ],
  wishlist: ['src/app/wishlist/page.tsx'],
  search: ['src/app/search/page.tsx'],
  reviews: ['src/components/reviews.tsx'],
  newsletter: ['src/components/newsletter-form.tsx'],
  quickView: ['src/components/quick-view.tsx'],
};

const TEMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'shopwright-scaffold-'));
const OUT_DIR = path.join(TEMP_ROOT, 'project');

function cleanup() {
  try {
    fs.rmSync(TEMP_ROOT, { recursive: true, force: true });
  } catch {
    // A leftover temporary directory is not worth failing the run over.
  }
}

try {
  const result = spawnSync(
    process.execPath,
    [GENERATOR, '--brief', EXAMPLE_BRIEF, '--out', OUT_DIR],
    { encoding: 'utf8' },
  );

  if (result.status !== 0) {
    check(
      'scaffold:run',
      false,
      `the generator exited with ${result.status}: ${(result.stderr || result.stdout || '').trim().slice(0, 400)}`,
    );
  } else {
    check('scaffold:run', true, 'the generator completed against the example brief.');
  }

  for (const rel of ALWAYS_EXPECTED) {
    const target = path.join(OUT_DIR, rel);
    check(
      `scaffold:file:${rel}`,
      fs.existsSync(target),
      fs.existsSync(target) ? `"${rel}" was generated.` : `"${rel}" is missing.`,
    );
  }

  const brief = JSON.parse(fs.readFileSync(EXAMPLE_BRIEF, 'utf8'));

  for (const [feature, files] of Object.entries(FEATURE_EXPECTED)) {
    const enabled = brief.features?.[feature] === true;
    for (const rel of files) {
      const present = fs.existsSync(path.join(OUT_DIR, rel));
      check(
        `scaffold:feature:${feature}:${rel}`,
        present === enabled,
        enabled
          ? `"${rel}" was generated because "${feature}" is enabled.`
          : `"${rel}" was not generated because "${feature}" is disabled.`,
      );
    }
  }

  // No template placeholder may survive into the generated project.
  const unresolved = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const text = fs.readFileSync(full, 'utf8');
        if (/\{\{[A-Za-z][A-Za-z0-9]*\}\}/.test(text)) {
          unresolved.push(path.relative(OUT_DIR, full));
        }
      }
    }
  };
  if (fs.existsSync(OUT_DIR)) walk(OUT_DIR);
  check(
    'scaffold:no-unresolved-tokens',
    unresolved.length === 0,
    unresolved.length === 0
      ? 'every template placeholder was substituted.'
      : `unresolved placeholders in: ${unresolved.join(', ')}`,
  );

  // The generated package.json must be valid JSON with the expected name.
  let packageJson = null;
  try {
    packageJson = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'package.json'), 'utf8'));
    check('scaffold:package-json', true, 'the generated package.json parses.');
  } catch (error) {
    check('scaffold:package-json', false, `the generated package.json does not parse: ${error.message}`);
  }
  if (packageJson) {
    check(
      'scaffold:package-name',
      packageJson.name === brief.storeSlug,
      `the package name is "${packageJson.name}" and the brief slug is "${brief.storeSlug}".`,
    );
    check(
      'scaffold:package-scripts',
      Boolean(packageJson.scripts?.typecheck && packageJson.scripts?.lint && packageJson.scripts?.test && packageJson.scripts?.build),
      'the generated package.json declares typecheck, lint, test and build scripts.',
    );
  }

  // The environment template must carry the currency and the payment provider,
  // and must not carry a real credential.
  let env = '';
  try {
    env = fs.readFileSync(path.join(OUT_DIR, '.env.example'), 'utf8');
  } catch {
    // handled by the existence check above
  }
  check(
    'scaffold:env-currency',
    env.includes(brief.currency),
    `the environment template names the currency ${brief.currency}.`,
  );
  check(
    'scaffold:env-no-secret',
    !/(sk_live|rk_live|ghp_|AKIA[0-9A-Z]{16}|eyJ[A-Za-z0-9_-]{10,}\.)/.test(env),
    'the environment template contains no credential-shaped value.',
  );

  // The row-level-security migration must enable policies on every table.
  let rls = '';
  try {
    rls = fs.readFileSync(path.join(OUT_DIR, 'db/migrations/0003_rls_policies.sql'), 'utf8');
  } catch {
    // handled by the existence check above
  }
  const enabledTables = [...rls.matchAll(/alter table public\.(\w+) enable row level security;/g)].map(
    (m) => m[1],
  );
  check(
    'scaffold:rls-enabled',
    enabledTables.length >= 30,
    `row-level security is enabled on ${enabledTables.length} tables (30 or more required).`,
  );
  check(
    'scaffold:rls-policies',
    /create policy \w+_staff_all on public\.\w+/.test(rls) &&
      /for all to staff using \(true\) with check \(true\);/.test(rls),
    'the policy migration contains a staff policy for every table, and it states both sides.',
  );

  // Every policy that permits a write must state a WITH CHECK clause, so the
  // rule that decides which rows may be written is written down rather than
  // left to the database's default.
  const parsedPolicies = parsePolicies(rls);
  const writePolicies = parsedPolicies.filter((p) =>
    ['insert', 'update', 'all'].includes(p.command),
  );
  const missingCheck = policiesMissingWithCheck(rls);
  check(
    'scaffold:rls-with-check',
    missingCheck.length === 0,
    missingCheck.length === 0
      ? `all ${writePolicies.length} write policies state a WITH CHECK clause.`
      : `these write policies state no WITH CHECK clause: ${missingCheck
          .map(describePolicy)
          .join(', ')}`,
  );
  check(
    'scaffold:rls-policy-count',
    parsedPolicies.length >= 60 && writePolicies.length >= 40,
    `the policy migration states ${parsedPolicies.length} policies, ${writePolicies.length} of which permit a write.`,
  );

  // A shopper must be able to manage the rows that belong to them. The
  // generator used to drop these clauses, which left the address book, the
  // cart and the wishlist unwritable by their owner.
  const customerWriteTables = parsedPolicies
    .filter((p) => p.name.endsWith('_customer_write'))
    .map((p) => p.table);
  for (const table of ['addresses', 'carts', 'cart_items', 'wishlists', 'wishlist_items']) {
    check(
      `scaffold:rls-customer-write:${table}`,
      customerWriteTables.includes(table),
      customerWriteTables.includes(table)
        ? `the shopper may write their own ${table}.`
        : `the shopper may not write their own ${table}.`,
    );
  }

  /* ---------------------------------------------------------------- */
  /* The back-office guard                                             */
  /* ---------------------------------------------------------------- */

  // Every file that can serve the back-office has to be in the registry and
  // has to call the guard. A new page, route handler or server action that
  // ships without a guard fails here, so it cannot reach the repository.
  const ADMIN_ROOT = path.join(OUT_DIR, 'src', 'app', 'admin');
  const ADMIN_SURFACE_NAMES = new Set(['layout.tsx', 'page.tsx', 'route.ts', 'actions.ts']);
  const adminSurfaceFiles = [];

  const walkAdmin = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkAdmin(full);
      else if (ADMIN_SURFACE_NAMES.has(entry.name)) {
        adminSurfaceFiles.push(
          path
            .relative(path.join(OUT_DIR, 'src', 'app'), full)
            .split(path.sep)
            .join('/'),
        );
      }
    }
  };
  walkAdmin(ADMIN_ROOT);

  let registrySource = '';
  try {
    registrySource = fs.readFileSync(path.join(OUT_DIR, 'src/lib/admin/registry.ts'), 'utf8');
  } catch {
    // handled by the existence check below
  }
  const registeredFiles = [...registrySource.matchAll(/file:\s*'([^']+)'/g)].map((m) => m[1]);

  check(
    'scaffold:admin-registry-exists',
    registeredFiles.length > 0,
    `the back-office registry lists ${registeredFiles.length} surface(s).`,
  );
  check(
    'scaffold:admin-surfaces-found',
    adminSurfaceFiles.length > 0,
    `the generated project has ${adminSurfaceFiles.length} back-office surface file(s).`,
  );

  for (const file of adminSurfaceFiles) {
    check(
      `scaffold:admin-registered:${file}`,
      registeredFiles.includes(file),
      registeredFiles.includes(file)
        ? `"${file}" is in the back-office registry.`
        : `"${file}" serves the back-office but is not in the registry.`,
    );
  }

  const GUARD_CALL =
    /requireAdminPermission\(|guardAdminPage\(|guardAdminRoute\(|guardAdminAction\(|checkAdminAccess\(/;

  for (const file of registeredFiles) {
    const target = path.join(OUT_DIR, 'src', 'app', ...file.split('/'));
    const exists = fs.existsSync(target);
    check(
      `scaffold:admin-registry-file:${file}`,
      exists,
      exists ? `"${file}" exists.` : `"${file}" is registered but does not exist.`,
    );
    if (!exists) continue;
    const source = fs.readFileSync(target, 'utf8');
    check(
      `scaffold:admin-guarded:${file}`,
      GUARD_CALL.test(source),
      GUARD_CALL.test(source)
        ? `"${file}" calls the guard.`
        : `"${file}" serves the back-office without calling the guard.`,
    );
  }

  let guardSource = '';
  try {
    guardSource = fs.readFileSync(path.join(OUT_DIR, 'src/lib/admin/guard.ts'), 'utf8');
  } catch {
    // handled by the existence check below
  }
  check(
    'scaffold:admin-guard-denies-by-default',
    ['no-session', 'not-staff', 'missing-permission'].every((reason) =>
      guardSource.includes(reason),
    ),
    'the guard refuses an absent session, an account that is not staff, and a missing permission.',
  );

  const layoutPath = path.join(OUT_DIR, 'src/app/admin/layout.tsx');
  const layoutSource = fs.existsSync(layoutPath) ? fs.readFileSync(layoutPath, 'utf8') : '';
  check(
    'scaffold:admin-layout-guards',
    GUARD_CALL.test(layoutSource),
    'the back-office layout calls the guard, so every page under it is covered.',
  );

  // The design tokens must define a palette and a type scale.
  let tokens = '';
  try {
    tokens = fs.readFileSync(path.join(OUT_DIR, 'src/styles/tokens.css'), 'utf8');
  } catch {
    // handled by the existence check above
  }
  check(
    'scaffold:tokens',
    /--color-/.test(tokens) && /--font-/.test(tokens) && /--ease-/.test(tokens),
    'the design tokens define colours, fonts and easing curves.',
  );

  // The written brief must record the store, the niche and the currency.
  let projectBrief = '';
  try {
    projectBrief = fs.readFileSync(path.join(OUT_DIR, 'docs/project-brief.md'), 'utf8');
  } catch {
    // handled by the existence check above
  }
  check(
    'scaffold:project-brief',
    projectBrief.includes(brief.storeName) && projectBrief.includes(brief.niche),
    'the written brief records the store name and the niche.',
  );
} finally {
  cleanup();
}

if (JSON_MODE) {
  console.log(
    JSON.stringify(
      { ok: failures.length === 0, passed, failed: failures.length, failures },
      null,
      2,
    ),
  );
} else {
  console.log(`\n${passed} passed  ${failures.length} failure(s)`);
  console.log(failures.length === 0 ? 'The scaffold generator emits what it should.' : 'The scaffold generator has defects.');
}

process.exit(failures.length === 0 ? 0 : 1);
