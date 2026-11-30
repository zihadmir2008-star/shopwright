/**
 * Renders docs/media/workflow.html into a real animated GIF.
 *
 * The HTML exposes window.__applyAt(t), so the timeline is deterministic: we
 * seek to each frame time and screenshot it. The PNG frames are then encoded
 * with gifsicle (a real, widely-used GIF encoder) rather than a hand-rolled
 * LZW implementation.
 *
 *   node tools/make-gif.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const MEDIA = path.join(ROOT, 'docs', 'media');
const SRC = path.join(MEDIA, 'workflow.html');
const OUT = path.join(MEDIA, 'workflow-animation.gif');
const FRAMES = path.join(ROOT, '.gif-frames');

const FPS = 8;
const DURATION = 9;
const WIDTH = 900;
const HEIGHT = 600;
// Render the 900x600 layout at 70% device scale so the animation is small
// enough to sit in a README without losing legibility.
const SCALE = 0.7;

/** Locate the gifsicle binary that ships with the npm package. */
function findGifsicle() {
  const pkg = path.join(ROOT, 'node_modules', 'gifsicle');
  if (!fs.existsSync(pkg)) return null;
  const stack = [pkg];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name === 'gifsicle.exe' || entry.name === 'gifsicle') return full;
    }
  }
  return null;
}

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

/* ---------------- capture ---------------- */
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: SCALE,
});
await page.goto(`file:///${SRC.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });

const total = Math.round(DURATION * FPS);
const files = [];
const frameHashes = [];
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.__applyAt(t), i / FPS);
  await page.waitForTimeout(40);
  const file = path.join(FRAMES, `frame-${String(i).padStart(4, '0')}.png`);
  const shot = await page.screenshot({ path: file });
  let h = 0x811c9dc5;
  for (let b = 0; b < shot.length; b++) {
    h ^= shot[b];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  frameHashes.push(h.toString(16));
  files.push(file);
}
await browser.close();
process.stdout.write(`captured ${total} frames\n`);
process.stdout.write(
  `source frame fingerprints: ${new Set(frameHashes).size} distinct of ${frameHashes.length}\n`,
);
if (new Set(frameHashes).size < 2) {
  process.stderr.write('FAIL: the captured source frames are identical\n');
  process.exit(1);
}

/* ---------------- encode ---------------- */
// gifsicle reads GIF, not PNG, so each frame is converted with sharp first.
const sharp = (await import('sharp')).default;
const gifFrames = [];
for (const file of files) {
  const out = file.replace(/\.png$/, '.gif');
  await sharp(file).gif({ effort: 7, colours: 64 }).toFile(out);
  gifFrames.push(out);
}
process.stdout.write(`converted ${gifFrames.length} frames to GIF\n`);

const gifsicle = findGifsicle();
if (!gifsicle) {
  process.stderr.write('gifsicle binary not found. Install it with: npm i -D gifsicle\n');
  process.exit(2);
}

const delay = Math.round(100 / FPS);
execFileSync(
  gifsicle,
  [
    '--delay',
    String(delay),
    '--loopcount=0',
    '--colors',
    '64',
    '--optimize=2',
    '-o',
    OUT,
    ...gifFrames,
  ],
  { stdio: 'inherit' },
);

fs.rmSync(FRAMES, { recursive: true, force: true });

/* ---------------- verify ---------------- */
const info = execFileSync(gifsicle, ['--info', OUT], { encoding: 'utf8' });
const frameCount = (info.match(/image #\d+/g) ?? []).length;

const bytes = fs.readFileSync(OUT);
const magic = bytes.subarray(0, 6).toString('latin1');

process.stdout.write(`gifsicle reports ${frameCount} frames\n`);
process.stdout.write(`file size: ${(bytes.length / 1024 / 1024).toFixed(2)} MB\n`);
process.stdout.write(`GIF magic: ${JSON.stringify(magic)}\n`);

if (magic !== 'GIF89a' && magic !== 'GIF87a') {
  process.stderr.write('not a GIF\n');
  process.exit(1);
}
if (frameCount < 2 || frameCount > total) {
  process.stderr.write(`frame count out of range: ${frameCount} (expected 2..${total})\n`);
  process.exit(1);
}

// The real test: does a browser decode it into a picture that actually moves?
// The GIF must be navigated to directly — loaded into a page from `about:blank`
// Chromium shows a static poster frame instead of animating.
const check = await chromium.launch();
const checkPage = await check.newPage({ viewport: { width: 700, height: 500 } });
await checkPage.goto(`file:///${OUT.replace(/\\/g, '/')}`, { waitUntil: 'load' });
await checkPage
  .waitForFunction(
    () => {
      const i = document.querySelector('img');
      return i && i.complete && i.naturalWidth > 0;
    },
    { timeout: 15000 },
  )
  .catch(() => {});

const samples = [];
for (const wait of [250, 700, 700, 700, 700]) {
  await checkPage.waitForTimeout(wait);
  const shot = await checkPage.screenshot({ type: 'png' });
  let h = 0x811c9dc5;
  for (let b = 0; b < shot.length; b++) {
    h ^= shot[b];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  samples.push({ hash: h.toString(16), bytes: shot.length });
}
await check.close();

for (const [i, s] of samples.entries()) {
  process.stdout.write(`screen frame ${i}: ${s.hash} (${s.bytes} bytes)\n`);
}

const distinctFrames = new Set(samples.map((s) => s.hash)).size;

if (distinctFrames < 2) {
  process.stderr.write('FAIL: the browser shows the same frame every time\n');
  process.exit(1);
}

process.stdout.write(
  `\nGIF written with ${frameCount} frames, ${(bytes.length / 1024 / 1024).toFixed(2)} MB, ` +
    `and it decodes and animates in a browser.\n`,
);
