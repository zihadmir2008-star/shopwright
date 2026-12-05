import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/**
 * Captures the scenario acceptance screenshots.
 *
 * Every screenshot is a real page from the running scenario application at a
 * matched viewport. Nothing here is generated artwork standing in for a UI —
 * the images are the apps.
 *
 *   node tools/capture-scenarios.mjs            # all apps that answer
 *   node tools/capture-scenarios.mjs portfolio  # one app
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGETS_FILE = path.join(ROOT, 'tools', 'scenario-capture-targets.json');
const OUT_DIR = path.join(ROOT, 'validation', 'scenario-results', 'screenshots');

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const only = process.argv[2];
const targets = JSON.parse(fs.readFileSync(TARGETS_FILE, 'utf8')).filter(
  (target) => !only || target.app === only,
);

fs.mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch();
const results = [];

for (const target of targets) {
  let reachable = true;
  try {
    const probe = await fetch(target.baseUrl, { signal: AbortSignal.timeout(4000) });
    reachable = probe.ok;
  } catch {
    reachable = false;
  }

  if (!reachable) {
    process.stdout.write(`SKIP ${target.app} — ${target.baseUrl} is not answering\n`);
    results.push({ app: target.app, skipped: true });
    continue;
  }

  for (const viewport of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    });
    const page = await context.newPage();

    for (const route of target.routes) {
      const url = `${target.baseUrl}${route.path}`;
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 });
        await page.evaluate(() => document.fonts?.ready);
        // The reveal animations start at opacity 0 — wait for them to settle so
        // the capture shows the finished page rather than a blank frame.
        await page.waitForTimeout(1400);
        const file = path.join(OUT_DIR, `${target.app}-${route.name}-${viewport.name}.png`);
        await page.screenshot({ path: file, fullPage: Boolean(route.fullPage) });
        results.push({ app: target.app, route: route.path, viewport: viewport.name, file });
        process.stdout.write(`captured ${path.relative(ROOT, file)}\n`);
      } catch (error) {
        results.push({
          app: target.app,
          route: route.path,
          viewport: viewport.name,
          error: error instanceof Error ? error.message : String(error),
        });
        process.stdout.write(`FAILED ${target.app} ${route.path} ${viewport.name}\n`);
      }
    }

    await context.close();
  }
}

await browser.close();

fs.writeFileSync(
  path.join(ROOT, 'validation', 'scenario-results', 'capture-report.json'),
  `${JSON.stringify({ capturedAt: new Date().toISOString(), results }, null, 2)}\n`,
  'utf8',
);

process.stdout.write(`\n${results.filter((r) => !r.skipped && !r.error).length} screenshots written\n`);
