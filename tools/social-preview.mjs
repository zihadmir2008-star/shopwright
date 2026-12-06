#!/usr/bin/env node
/**
 * Generates the social preview image.
 *
 * GitHub shows this image at the top of a repository page and in the link
 * preview of a release. It is 1280x640, it is drawn entirely from code, and it
 * contains **no screenshot of anything** — the repository's rule is that no
 * interface screenshot is committed, and that rule applies to this image too.
 *
 *   node tools/social-preview.mjs
 *   node tools/social-preview.mjs --out docs/media/social-preview.png
 *
 * The image is rendered with the system Chrome through playwright-core, the
 * same way the motion explainer is rendered, so the type is the type the
 * browser will actually use.
 *
 * Note on the repository name: the image deliberately carries **no URL**. The
 * repository is being renamed to `shopwright`, and a URL baked into a raster
 * image cannot be updated by a link change.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const WIDTH = 1280;
const HEIGHT = 640;
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function parseArgs(argv) {
  const opts = { out: path.join(ROOT, 'docs', 'media', 'social-preview.png') };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') opts.out = path.resolve(argv[++i]);
    else if (argv[i] === '--help') {
      process.stdout.write('usage: node tools/social-preview.mjs [--out FILE]\n');
      process.exit(0);
    }
  }
  return opts;
}

/**
 * The brand mark, redrawn from `docs/media/logo.svg` so the preview and the
 * logo are the same shape. It is the storefront frame with its four blocks.
 */
const MARK = `
  <g transform="translate(92 168) scale(0.62)">
    <rect x="36" y="52" width="440" height="372" rx="44" fill="none" stroke="#fafaf9" stroke-width="22" stroke-opacity="0.92"/>
    <rect x="36" y="52" width="440" height="74" rx="44" fill="#fafaf9" fill-opacity="0.92"/>
    <rect x="36" y="104" width="440" height="22" fill="#fafaf9" fill-opacity="0.92"/>
    <rect x="96"  y="176" width="118" height="92" rx="18" fill="#f59e0b"/>
    <rect x="242" y="176" width="118" height="92" rx="18" fill="#d6d3d1"/>
    <rect x="96"  y="296" width="118" height="92" rx="18" fill="#e7e5e4"/>
    <rect x="242" y="296" width="118" height="92" rx="18" fill="#57534e"/>
    <path d="M96 388 H360" stroke="#f59e0b" stroke-width="14" stroke-linecap="round"/>
    <circle cx="416" cy="388" r="14" fill="#f59e0b"/>
  </g>`;

function page() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden;
    background: linear-gradient(135deg, #1c1917 0%, #2b2520 48%, #43362a 100%);
    color: #fafaf9;
    font-family: "Segoe UI", Verdana, system-ui, sans-serif;
    position: relative;
  }
  .grid {
    position: absolute; inset: 0;
    background-image:
      linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px);
    background-size: 48px 48px;
  }
  .glow {
    position: absolute; width: 620px; height: 520px; right: -120px; top: -160px;
    background: radial-gradient(circle at center, rgba(245,158,11,0.34), rgba(245,158,11,0) 68%);
  }
  .glow2 {
    position: absolute; width: 520px; height: 420px; left: -180px; bottom: -220px;
    background: radial-gradient(circle at center, rgba(120,113,108,0.36), rgba(120,113,108,0) 70%);
  }
  .inner { position: relative; padding: 64px 92px; height: 100%; display: flex; flex-direction: column; }
  .row { display: flex; align-items: center; gap: 44px; flex: 0 0 auto; }
  h1 {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 96px; line-height: 1; font-weight: 400; letter-spacing: -0.02em;
  }
  .rule { width: 168px; height: 5px; border-radius: 3px; margin: 26px 0 24px;
          flex: 0 0 auto;
          background: linear-gradient(180deg, #f59e0b, #b45309); }
  .tagline { font-size: 32px; color: #d6d3d1; flex: 0 0 auto; }
  .tagline b { color: #fbbf24; font-weight: 600; }
  .meta {
    margin-top: auto; font-family: Consolas, "Courier New", monospace;
    font-size: 22px; letter-spacing: 0.16em; text-transform: uppercase; color: #a8a29e;
    flex: 0 0 auto;
  }
</style>
</head>
<body>
  <div class="grid"></div>
  <div class="glow"></div>
  <div class="glow2"></div>
  <div class="inner">
    <div class="row">
      <svg width="344" height="344" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${MARK}</svg>
      <div>
        <h1>Shopwright</h1>
      </div>
    </div>
    <div class="rule"></div>
    <div class="tagline">One sentence. A complete store. <b>An honest report.</b></div>
    <div class="meta">agent skill &middot; e-commerce &middot; security gate &middot; MIT</div>
  </div>
</body>
</html>`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: WIDTH, height: HEIGHT },
      deviceScaleFactor: 1,
      colorScheme: 'dark',
    });
    const p = await context.newPage();
    await p.setContent(page(), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);

    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    await p.screenshot({ path: opts.out, type: 'png' });

    const { size } = fs.statSync(opts.out);
    process.stdout.write(
      `wrote ${path.relative(ROOT, opts.out)} — ${WIDTH}x${HEIGHT}, ${size.toLocaleString('en-US')} bytes\n`,
    );
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  process.stderr.write(`social preview failed: ${error.stack || error.message}\n`);
  process.exit(1);
});
