/**
 * Matched-viewport screenshot capture and visual comparison.
 *
 * Captures the reference site and the local implementation at identical
 * viewport sizes, then produces side-by-side composites and pixel-difference
 * images for each pair.
 *
 *   node tools/capture.mjs [outDir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const OUT = path.join(ROOT, 'validation', 'visual-comparisons');
const IMPLEMENTATION = process.env.IMPLEMENTATION_URL ?? 'http://localhost:3000';
const REFERENCE = 'https://nutrobite.com';

const VIEWPORTS = [
  { id: 'desktop-1440x900', width: 1440, height: 900 },
  { id: 'desktop-1920x1080', width: 1920, height: 1080 },
  { id: 'tablet-768x1024', width: 768, height: 1024 },
  { id: 'mobile-390x844', width: 390, height: 844 },
  { id: 'mobile-360x800', width: 360, height: 800 },
];

/** Page pairs: reference path -> implementation path. */
const PAIRS = [
  { id: 'home', reference: '/', implementation: '/' },
  { id: 'shop', reference: '/shop/', implementation: '/shop' },
  {
    id: 'product',
    reference: '/product/chocolate-gur/',
    implementation: '/product/cairn-ridge-low',
  },
  { id: 'cart', reference: '/cart/', implementation: '/cart' },
  { id: 'account', reference: '/my-account/', implementation: '/login' },
];

const CONSENT = /cookie|consent|gdpr/i;

async function settle(page) {
  await page.waitForLoadState('domcontentloaded').catch(() => {});
  // Scroll through the page so lazy content settles, then return to the top.
  await page
    .evaluate(async () => {
      await new Promise((resolve) => {
        let total = 0;
        const timer = window.setInterval(() => {
          total += window.innerHeight;
          window.scrollTo(0, total);
          if (total >= document.body.scrollHeight) {
            window.clearInterval(timer);
            window.scrollTo(0, 0);
            resolve();
          }
        }, 120);
        window.setTimeout(() => {
          window.clearInterval(timer);
          window.scrollTo(0, 0);
          resolve();
        }, 6000);
      });
    })
    .catch(() => {});
  await page.waitForTimeout(1200);
}

async function dismissBanners(page) {
  const candidates = [
    'button:has-text("Accept")',
    'button:has-text("Accept all")',
    'button:has-text("I agree")',
    '[id*="cookie"] button',
    '[class*="cookie"] button',
  ];
  for (const selector of candidates) {
    const el = page.locator(selector).first();
    if (await el.count()) {
      await el.click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(400);
      return;
    }
  }
}

async function capture(browser, base, path, viewport, file) {
  if (fs.existsSync(file)) {
    return { status: 200, errors: ['skipped — already captured'], skipped: true };
  }

  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`.slice(0, 200)));

  let status = 0;
  try {
    const response = await page.goto(`${base}${path}`, {
      waitUntil: 'domcontentloaded',
      timeout: 45000,
    });
    status = response?.status() ?? 0;
    await dismissBanners(page);
    await settle(page);
    await page.screenshot({ path: file, fullPage: false });
  } catch (error) {
    errors.push(`capture: ${error instanceof Error ? error.message : String(error)}`.slice(0, 200));
  }

  await context.close();
  return { status, errors };
}

function compose(referenceFile, implementationFile, outFile) {
  const a = PNG.sync.read(fs.readFileSync(referenceFile));
  const b = PNG.sync.read(fs.readFileSync(implementationFile));

  const width = Math.max(a.width, b.width);
  const height = a.height + b.height;
  const canvas = new PNG({ width, height });
  PNG.bitblt(a, canvas, 0, 0, a.width, a.height, 0, 0);
  PNG.bitblt(b, canvas, 0, 0, b.width, b.height, 0, a.height);

  // Divider line
  for (let x = 0; x < width; x++) {
    const idx = (a.height * width + x) * 4;
    canvas.data[idx] = 0;
    canvas.data[idx + 1] = 0;
    canvas.data[idx + 2] = 0;
    canvas.data[idx + 3] = 255;
  }

  fs.writeFileSync(outFile, PNG.sync.write(canvas));
}

function difference(referenceFile, implementationFile, outFile) {
  const a = PNG.sync.read(fs.readFileSync(referenceFile));
  const b = PNG.sync.read(fs.readFileSync(implementationFile));

  const width = Math.min(a.width, b.width);
  const height = Math.min(a.height, b.height);

  const croppedA = new PNG({ width, height });
  const croppedB = new PNG({ width, height });
  PNG.bitblt(a, croppedA, 0, 0, width, height, 0, 0);
  PNG.bitblt(b, croppedB, 0, 0, width, height, 0, 0);

  const diff = new PNG({ width, height });
  const changed = pixelmatch(croppedA.data, croppedB.data, diff.data, width, height, {
    threshold: 0.15,
    includeAA: false,
  });

  fs.writeFileSync(outFile, PNG.sync.write(diff));
  return { changed, total: width * height, percent: (changed / (width * height)) * 100 };
}

async function main() {
  const refDir = path.join(OUT, 'reference');
  const impDir = path.join(OUT, 'implementation');
  const sideDir = path.join(OUT, 'side-by-side');
  const diffDir = path.join(OUT, 'difference');
  for (const dir of [refDir, impDir, sideDir, diffDir]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const browser = await chromium.launch();
  const results = [];

  for (const pair of PAIRS) {
    for (const viewport of VIEWPORTS) {
      const refFile = path.join(refDir, `${pair.id}-${viewport.id}.png`);
      const impFile = path.join(impDir, `${pair.id}-${viewport.id}.png`);
      const sideFile = path.join(sideDir, `${pair.id}-${viewport.id}.png`);
      const diffFile = path.join(diffDir, `${pair.id}-${viewport.id}.png`);

      const ref = await capture(browser, REFERENCE, pair.reference, viewport, refFile);
      const imp = await capture(browser, IMPLEMENTATION, pair.implementation, viewport, impFile);

      let comparison = null;
      if (fs.existsSync(refFile) && fs.existsSync(impFile)) {
        try {
          compose(refFile, impFile, sideFile);
          const d = difference(refFile, impFile, diffFile);
          comparison = {
            changedPixels: d.changed,
            totalPixels: d.total,
            changedPercent: Number(d.percent.toFixed(2)),
          };
        } catch (error) {
          comparison = { error: error instanceof Error ? error.message : String(error) };
          process.stderr.write(`DIFF ERROR ${pair.id}/${viewport.id}: ${comparison.error}\n`);
        }
      }

      results.push({
        page: pair.id,
        viewport: viewport.id,
        reference: {
          url: `${REFERENCE}${pair.reference}`,
          status: ref.status,
          consoleErrors: ref.errors,
        },
        implementation: {
          url: `${IMPLEMENTATION}${pair.implementation}`,
          status: imp.status,
          consoleErrors: imp.errors,
        },
        comparison,
      });

      process.stdout.write(
        `${pair.id} @ ${viewport.id}: ref=${ref.status} imp=${imp.status} diff=${
          comparison?.changedPercent ?? comparison?.error ?? 'pending'
        }\n`,
      );

      // Persist after every pair so a long run is never lost.
      fs.writeFileSync(
        path.join(OUT, 'capture-report.json'),
        JSON.stringify(
          { capturedAt: new Date().toISOString(), viewports: VIEWPORTS, pairs: PAIRS, results },
          null,
          2,
        ),
      );
    }
  }

  await browser.close();

  fs.writeFileSync(
    path.join(OUT, 'capture-report.json'),
    JSON.stringify({ capturedAt: new Date().toISOString(), viewports: VIEWPORTS, pairs: PAIRS, results }, null, 2),
  );
  process.stdout.write(`\ncapture report written to ${path.join(OUT, 'capture-report.json')}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error?.stack ?? error}\n`);
  process.exit(1);
});
