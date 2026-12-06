#!/usr/bin/env node
/**
 * Shopwright accessibility audit.
 *
 * Drives the system Chrome with `playwright-core` and runs `@axe-core/playwright`
 * over a list of routes of an already-running storefront. The tool starts no
 * server of its own: it takes a base URL and audits whatever is listening there.
 *
 * Usage:
 *   node tools/a11y/audit.mjs http://localhost:3000
 *   node tools/a11y/audit.mjs http://localhost:3000 --routes /,/shop,/cart
 *   node tools/a11y/audit.mjs http://localhost:3000 --slug classic-weekender
 *   node tools/a11y/audit.mjs http://localhost:3000 --json out/last-run.json
 *
 * Exit codes:
 *   0  no serious or critical violation was found
 *   1  at least one serious or critical violation was found (gate failure)
 *   2  the audit could not run at all (bad arguments, browser missing, ...)
 *
 * Scope note: this is an *automated* pass. It does not replace a manual
 * screen-reader pass (NVDA / JAWS / VoiceOver), a keyboard-only walkthrough, or
 * a zoom/reflow check. See docs/accessibility.md.
 */

import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..', '..');
const DEFAULT_OUTPUT = join(HERE, 'last-run.json');
const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DEFAULT_CATALOGUE = join(
  REPO_ROOT,
  'showcase',
  'reference-store',
  'src',
  'lib',
  'catalogue.ts',
);

/** WCAG 2.0/2.1/2.2 at level A and AA. */
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];

const BASE_ROUTES = [
  '/',
  '/shop',
  '/product',
  '/cart',
  '/checkout',
  '/account',
  '/wishlist',
  '/admin',
  '/search',
];

function parseArgs(argv) {
  const options = {
    baseUrl: null,
    routes: null,
    slug: null,
    catalogue: DEFAULT_CATALOGUE,
    chrome: DEFAULT_CHROME,
    json: DEFAULT_OUTPUT,
    selfCheck: false,
    cart: false,
    dialogs: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new Error(`Missing value for ${arg}`);
      }
      index += 1;
      return value;
    };

    switch (arg) {
      case '--routes':
        options.routes = next()
          .split(',')
          .map((route) => route.trim())
          .filter(Boolean);
        break;
      case '--slug':
        options.slug = next();
        break;
      case '--catalogue': {
        const cataloguePath = next();
        options.catalogue = isAbsolute(cataloguePath)
          ? cataloguePath
          : resolve(process.cwd(), cataloguePath);
        break;
      }
      case '--chrome':
        options.chrome = next();
        break;
      case '--json':
        options.json = next();
        break;
      case '--self-check':
        options.selfCheck = true;
        break;
      case '--cart':
        options.cart = true;
        break;
      case '--dialogs':
        options.dialogs = true;
        break;
      case '--help':
      case '-h':
        console.log(
          [
            'Usage: node tools/a11y/audit.mjs <baseUrl> [options]',
            '',
            '  --routes <a,b>      Routes to audit (default: the storefront set)',
            '  --slug <slug>       Product slug for the /product route',
            '  --catalogue <path>  Catalogue file to read the slug from',
            '  --chrome <path>     Chrome executable to drive',
            '  --json <path>       Where to write the machine-readable result',
            '  --self-check        Inject known defects first and prove axe reports them',
            '  --cart              Also audit /cart and /checkout with a filled cart cookie',
            '  --dialogs           Also audit the routes that hold a <dialog> with it opened',
          ].join('\n'),
        );
        process.exit(0);
        break;
      default:
        if (arg.startsWith('--')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (options.baseUrl === null) {
          options.baseUrl = arg;
        }
    }
  }

  if (!options.baseUrl) {
    throw new Error('A base URL is required, for example: node tools/a11y/audit.mjs http://localhost:3000');
  }
  options.baseUrl = options.baseUrl.replace(/\/+$/, '');
  return options;
}

/**
 * Reads the product slug out of the reference catalogue so the `/product` route
 * points at a product that really exists.
 */
async function resolveSlug(cataloguePath, explicitSlug) {
  if (explicitSlug) return explicitSlug;
  try {
    const source = await readFile(cataloguePath, 'utf8');
    const match = source.match(/"slug"\s*:\s*"([^"]+)"/);
    if (match) return match[1];
  } catch {
    // The catalogue is optional: without it the product route is skipped.
  }
  return null;
}

async function packageVersion(name) {
  try {
    const require = createRequire(import.meta.url);
    const manifest = require.resolve(`${name}/package.json`);
    const parsed = JSON.parse(await readFile(manifest, 'utf8'));
    return parsed.version ?? null;
  } catch {
    // Some packages do not export ./package.json through "exports"; read the
    // manifest straight out of node_modules instead.
    try {
      const manifest = join(HERE, 'node_modules', ...name.split('/'), 'package.json');
      const parsed = JSON.parse(await readFile(manifest, 'utf8'));
      return parsed.version ?? null;
    } catch {
      return null;
    }
  }
}

async function waitForSettled(page) {
  await page.waitForLoadState('load').catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
  // Let React hydrate and client components settle before axe reads the DOM.
  await page.waitForTimeout(750);
}

function summarise(violation) {
  return {
    id: violation.id,
    impact: violation.impact ?? 'unknown',
    description: (violation.description ?? '').split('\n')[0].trim(),
    help: violation.help ?? null,
    helpUrl: violation.helpUrl ?? null,
    tags: violation.tags ?? [],
    nodeCount: violation.nodes.length,
    nodes: violation.nodes.slice(0, 10).map((node) => ({
      target: node.target,
      failureSummary: (node.failureSummary ?? '').split('\n')[0].trim() || null,
    })),
  };
}

async function auditRoute(context, baseUrl, route, state = 'default') {
  const page = await context.newPage();
  const url = `${baseUrl}${route}`;
  const record = {
    route,
    state,
    url,
    status: 'not-audited',
    reason: null,
    httpStatus: null,
    finalUrl: null,
    title: null,
    violationCount: 0,
    violations: [],
    incompleteCount: 0,
    passesCount: 0,
  };

  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
    record.httpStatus = response ? response.status() : null;
    await waitForSettled(page);

    if (state === 'dialog-open') {
      const opened = await page.evaluate(() => {
        const dialogs = Array.from(document.querySelectorAll('dialog'));
        for (const dialog of dialogs) {
          if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
        }
        return dialogs.length;
      });
      await page.waitForTimeout(300);
      if (opened === 0) {
        record.reason = 'no <dialog> element was present to open';
        return record;
      }
    }

    record.finalUrl = page.url();
    record.title = await page.title().catch(() => null);

    if (record.httpStatus !== null && record.httpStatus >= 400) {
      record.reason = `HTTP ${record.httpStatus}`;
      return record;
    }

    const finalPath = new URL(page.url()).pathname;
    if (finalPath !== route) {
      record.reason = `redirected to ${finalPath}`;
      return record;
    }

    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();

    record.status = 'audited';
    record.violations = results.violations.map(summarise);
    record.violationCount = record.violations.length;
    record.incompleteCount = results.incomplete.length;
    record.passesCount = results.passes.length;
    return record;
  } catch (error) {
    record.reason = `navigation or analysis failed: ${error.message}`;
    return record;
  } finally {
    await page.close().catch(() => {});
  }
}

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

function label(record) {
  return record.state === 'default' ? record.route : `${record.route} [${record.state}]`;
}

function printTable(records) {
  const header = [pad('ROUTE', 30), pad('STATUS', 12), pad('VIOLATIONS', 12), 'DETAIL'];
  console.log(header.join(''));
  console.log('-'.repeat(header.join('').length));

  for (const record of records) {
    const detail =
      record.status === 'audited'
        ? record.violations.length === 0
          ? 'none'
          : record.violations.map((violation) => `${violation.id} [${violation.impact}]`).join(', ')
        : `not audited - ${record.reason}`;

    console.log(
      [
        pad(label(record), 30),
        pad(record.status, 12),
        pad(record.violationCount, 12),
        detail,
      ].join(''),
    );
  }

  for (const record of records) {
    if (record.status !== 'audited') continue;
    console.log('');
    console.log(`Route ${label(record)} (${record.url})`);
    if (record.violations.length === 0) {
      console.log('  no violations');
      continue;
    }
    for (const violation of record.violations) {
      console.log(
        `  - ${violation.id} [${violation.impact}] ${violation.description} (${violation.nodeCount} node(s))`,
      );
      for (const node of violation.nodes.slice(0, 5)) {
        console.log(`      ${JSON.stringify(node.target)}`);
      }
      if (violation.nodeCount > 5) {
        console.log(`      ... ${violation.nodeCount - 5} more node(s)`);
      }
    }
  }
}

/**
 * Proves the audit pipeline can actually detect a violation.
 *
 * A clean report is only meaningful if the harness is capable of failing, so
 * this injects two textbook defects into a real page and asserts that axe
 * reports the matching rule ids.
 */
async function selfCheck(browser, baseUrl) {
  const expected = ['image-alt', 'button-name'];
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await waitForSettled(page);
  await page.evaluate(() => {
    const host = document.createElement('div');
    host.innerHTML = '<img src="/does-not-exist.png"><button type="button"></button>';
    document.body.appendChild(host);
  });

  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const found = results.violations.map((violation) => violation.id);
  const missing = expected.filter((id) => !found.includes(id));

  console.log('Self-check');
  console.log(`  injected defects: ${expected.join(', ')}`);
  console.log(`  axe reported:     ${found.join(', ') || '(nothing)'}`);
  await context.close();

  if (missing.length > 0) {
    console.error(`SELF-CHECK FAILED: axe did not report ${missing.join(', ')}`);
    return false;
  }
  console.log('SELF-CHECK OK: the harness detects known defects.');
  return true;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  const slug = await resolveSlug(options.catalogue, options.slug);
  const routes =
    options.routes ??
    BASE_ROUTES.map((route) => (route === '/product' ? (slug ? `/product/${slug}` : null) : route)).filter(
      Boolean,
    );

  const versions = {
    node: process.version,
    '@axe-core/playwright': await packageVersion('@axe-core/playwright'),
    'axe-core': await packageVersion('axe-core'),
    'playwright-core': await packageVersion('playwright-core'),
  };

  console.log(`Shopwright accessibility audit`);
  console.log(`base URL: ${options.baseUrl}`);
  console.log(`chrome:    ${options.chrome}`);
  console.log(`axe tags:  ${AXE_TAGS.join(', ')}`);
  console.log(`routes:    ${routes.join(', ')}`);
  console.log('');

  let browser;
  try {
    browser = await chromium.launch({
      executablePath: options.chrome,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
  } catch (error) {
    console.error(`Could not launch Chrome at ${options.chrome}: ${error.message}`);
    process.exit(2);
  }

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const records = [];

  if (options.selfCheck) {
    const ok = await selfCheck(browser, options.baseUrl);
    if (!ok) {
      await browser.close();
      process.exit(2);
    }
    console.log('');
  }

  for (const route of routes) {
    const record = await auditRoute(context, options.baseUrl, route, 'default');
    records.push(record);
  }
  await context.close();

  if (options.cart) {
    // The cart and the checkout render an empty state for a shopper with no
    // cookie. Audit the filled state too, otherwise the line items, the
    // quantity controls and the checkout form are never inspected.
    const cartContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await cartContext.addCookies([
      {
        name: 'sw_cart',
        value: encodeURIComponent(JSON.stringify([{ variantId: 'CW-1', quantity: 2 }])),
        url: options.baseUrl,
      },
    ]);
    for (const route of ['/cart', '/checkout']) {
      const record = await auditRoute(cartContext, options.baseUrl, route, 'cart-filled');
      records.push(record);
    }
    await cartContext.close();
  }

  if (options.dialogs) {
    // A <dialog> that is closed is not in the accessibility tree, so its
    // contents are never inspected. Open them before running axe.
    const dialogContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    for (const route of ['/shop', '/product/classic-weekender']) {
      const record = await auditRoute(dialogContext, options.baseUrl, route, 'dialog-open');
      records.push(record);
    }
    await dialogContext.close();
  }

  await browser.close();

  printTable(records);

  const audited = records.filter((record) => record.status === 'audited');
  const notAudited = records.filter((record) => record.status !== 'audited');
  const allViolations = audited.flatMap((record) => record.violations);
  const blocking = allViolations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );

  const byRule = {};
  for (const violation of allViolations) {
    const key = `${violation.id} [${violation.impact}]`;
    byRule[key] = byRule[key] ?? { id: violation.id, impact: violation.impact, description: violation.description, count: 0, routes: [] };
    byRule[key].count += 1;
    const route = records.find((record) => record.violations.includes(violation));
    if (route) {
      const name = label(route);
      if (!byRule[key].routes.includes(name)) byRule[key].routes.push(name);
    }
  }

  console.log('');
  console.log('Summary');
  console.log(`  routes audited:   ${audited.length}`);
  console.log(`  routes not audited: ${notAudited.length}`);
  for (const record of notAudited) {
    console.log(`    - ${label(record)}: ${record.reason}`);
  }
  console.log(`  total violations: ${allViolations.length}`);
  console.log(`  serious/critical: ${blocking.length}`);
  for (const [key, info] of Object.entries(byRule)) {
    console.log(`    - ${key} x${info.count} :: ${info.description}`);
  }

  const outputPath = isAbsolute(options.json) ? options.json : resolve(process.cwd(), options.json);
  const payload = {
    tool: 'shopwright-a11y-audit',
    generatedAt: new Date().toISOString(),
    baseUrl: options.baseUrl,
    browser: { executablePath: options.chrome, viewport: { width: 1440, height: 900 } },
    axeTags: AXE_TAGS,
    versions,
    routes: records,
    totals: {
      routesRequested: records.length,
      routesAudited: audited.length,
      routesNotAudited: notAudited.length,
      violations: allViolations.length,
      blocking: blocking.length,
      byImpact: allViolations.reduce((counts, violation) => {
        counts[violation.impact] = (counts[violation.impact] ?? 0) + 1;
        return counts;
      }, {}),
      byRule: Object.values(byRule),
    },
    manualScreenReaderPass: {
      performed: false,
      note: 'No manual screen-reader pass (NVDA, JAWS or VoiceOver) was performed. This run is an automated axe-core pass only.',
    },
  };

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log('');
  console.log(`wrote ${outputPath}`);

  if (blocking.length > 0) {
    console.error(`FAIL: ${blocking.length} serious or critical violation(s) found.`);
    process.exit(1);
  }
  console.log('PASS: no serious or critical violations.');
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
