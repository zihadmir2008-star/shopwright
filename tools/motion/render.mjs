#!/usr/bin/env node
/**
 * Shopwright motion — renderer.
 *
 *   node render.mjs [--fps 30] [--width 1920] [--height 1080] [--out DIR]
 *                   [--scenes-only] [--dry-run]
 *
 * How it works
 * ------------
 * 1. A headless Chrome (the system Chrome, driven by playwright-core) opens
 *    `scene.html`.
 * 2. `scene.html` exposes `window.renderAt(tSeconds)`, a pure function of the
 *    frame time. Nothing in the page uses CSS animation, transitions or
 *    wall-clock time, so frame N always renders identically.
 * 3. For frame N the renderer calls `window.renderAt(N / fps)` and takes one
 *    screenshot. The PNG sequence is written to a scratch directory OUTSIDE
 *    the repository.
 * 4. ffmpeg (from ffmpeg-static) encodes the MP4, the WebM and the GIF, and
 *    one frame of the sequence is copied out as the poster PNG.
 * 5. The scratch directory is removed. Nothing intermediate is left behind.
 *
 * The MP4 and the WebM carry no audio stream at all: the only input is a PNG
 * sequence and `-an` is passed explicitly.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from 'playwright-core';
import ffmpegPath from 'ffmpeg-static';

import {
  SCENES,
  DURATION,
  FPS,
  WIDTH,
  HEIGHT,
  frameToTime,
  frameCount,
  makeEasing,
  validateTimeline,
} from './timeline.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
const SCENE_FILE = path.join(HERE, 'scene.html');

// Scratch space lives outside the repository on purpose: PNG sequences are
// large and must never end up in the working tree.
const SCRATCH = path.resolve(HERE, '..', '..', '..', '.tooling', 'motion-check');
const FRAMES_DIR = path.join(SCRATCH, 'frames');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

/** One representative still per scene, used by --scenes-only. */
const SCENE_STILLS = {
  brief: 5.6,
  pipeline: 11.6,
  tokens: 18.8,
  security: 25.9,
  data: 31.1,
  title: 33.9,
};

/** Time used for the poster frame (the title card wordmark). */
const POSTER_TIME = 33.9;

/** Hard ceiling for the GIF, in bytes. 2 MB decimal. */
const GIF_MAX_BYTES = 2_000_000;

const GIF_LADDER = [
  { width: 960, fps: 20, colors: 192 },
  { width: 960, fps: 15, colors: 160 },
  { width: 800, fps: 12, colors: 128 },
  { width: 640, fps: 10, colors: 96 },
  { width: 640, fps: 10, colors: 64 },
  { width: 520, fps: 8, colors: 64 },
  { width: 480, fps: 8, colors: 48 },
  { width: 400, fps: 6, colors: 48 },
  { width: 360, fps: 6, colors: 32 },
  { width: 320, fps: 6, colors: 32 },
  { width: 320, fps: 5, colors: 24 },
];

// ------------------------------------------------------------------- flags
function parseArgs(argv) {
  const opts = {
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
    out: path.join(REPO, 'docs', 'media', 'motion'),
    scenesOnly: false,
    dryRun: false,
    keepFrames: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const need = (name) => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${name} needs a value`);
      return v;
    };
    switch (a) {
      case '--fps': opts.fps = Number(need('--fps')); break;
      case '--width': opts.width = Number(need('--width')); break;
      case '--height': opts.height = Number(need('--height')); break;
      case '--out': opts.out = path.resolve(need('--out')); break;
      case '--scenes-only': opts.scenesOnly = true; break;
      case '--dry-run': opts.dryRun = true; break;
      case '--keep-frames': opts.keepFrames = true; break;
      case '--help':
      case '-h':
        process.stdout.write(
          'usage: node render.mjs [--fps 30] [--width 1920] [--height 1080] ' +
          '[--out DIR] [--scenes-only] [--dry-run] [--keep-frames]\n'
        );
        process.exit(0);
        break;
      default:
        throw new Error(`unknown flag: ${a}`);
    }
  }
  if (!Number.isFinite(opts.fps) || opts.fps <= 0) throw new Error('--fps must be a positive number');
  if (!Number.isFinite(opts.width) || opts.width <= 0) throw new Error('--width must be a positive number');
  if (!Number.isFinite(opts.height) || opts.height <= 0) throw new Error('--height must be a positive number');
  return opts;
}

// ------------------------------------------------------------------ helpers
const log = (...a) => process.stdout.write(a.join(' ') + '\n');
const bytes = (n) => `${n.toLocaleString('en-US')} bytes`;
const pad = (n, w = 6) => String(n).padStart(w, '0');

function run(cmd, args, label) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    process.stderr.write(`\n[${label}] failed with exit code ${res.status}\n`);
    process.stderr.write((res.stderr || '').split('\n').slice(-40).join('\n') + '\n');
    throw new Error(`${label} failed`);
  }
  return res.stderr || '';
}

function ffmpeg(args, label) {
  log(`\n$ ffmpeg ${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`);
  return run(ffmpegPath, args, label);
}

function rmrf(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

// --------------------------------------------------------------- capture
async function captureFrames(page, opts, frames, times) {
  log(`\ncapturing ${times.length} frames at ${opts.fps} fps (${opts.width}x${opts.height})`);
  const started = Date.now();
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    await page.evaluate((tt) => window.renderAt(tt), t);
    await page.screenshot({ path: path.join(frames, `f_${pad(i)}.png`), animations: 'disabled' });
    if (i % 30 === 0 || i === times.length - 1) {
      const done = i + 1;
      const elapsed = (Date.now() - started) / 1000;
      const rate = done / elapsed;
      log(
        `  frame ${pad(done, 5)}/${times.length}  t=${t.toFixed(2)}s  ` +
        `${rate.toFixed(1)} fps captured  (${elapsed.toFixed(1)}s elapsed)`
      );
    }
  }
  const elapsed = (Date.now() - started) / 1000;
  log(`capture finished in ${elapsed.toFixed(1)}s (${(times.length / elapsed).toFixed(1)} frames/s)`);
  return times.length / elapsed;
}

// ------------------------------------------------------------------- main
async function main() {
  const opts = parseArgs(process.argv.slice(2));
  validateTimeline(SCENES);
  const outDir = opts.out;
  const mp4 = path.join(outDir, 'shopwright-motion.mp4');
  const webm = path.join(outDir, 'shopwright-motion.webm');
  const gif = path.join(outDir, 'shopwright-motion.gif');
  const poster = path.join(outDir, 'shopwright-motion-poster.png');

  const total = frameCount(opts.fps, DURATION);

  log('Shopwright motion renderer');
  log(`  ffmpeg      : ${ffmpegPath}`);
  log(`  chrome      : ${CHROME}`);
  log(`  output dir  : ${outDir}`);
  log(`  frame size  : ${opts.width}x${opts.height}`);
  log(`  frame rate  : ${opts.fps} fps`);
  log(`  duration    : ${DURATION}s (${total} frames)`);

  const frames = [];
  for (let i = 0; i < total; i++) frames.push(path.join(FRAMES_DIR, `f_${pad(i)}.png`));

  const mp4Args = [
    '-y', '-framerate', String(opts.fps), '-i', path.join(FRAMES_DIR, 'f_%06d.png'),
    '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-preset', 'slow',
    '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an',
    '-r', String(opts.fps), mp4,
  ];
  const webmArgs = [
    '-y', '-framerate', String(opts.fps), '-i', path.join(FRAMES_DIR, 'f_%06d.png'),
    '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', '-cpu-used', '4',
    '-pix_fmt', 'yuv420p', '-an', '-r', String(opts.fps), webm,
  ];

  if (opts.dryRun) {
    log('\n--dry-run: nothing was rendered.');
    log('planned commands:');
    log(`  ffmpeg ${mp4Args.join(' ')}`);
    log(`  ffmpeg ${webmArgs.join(' ')}`);
    for (const step of GIF_LADDER) {
      log(
        `  ffmpeg -y -framerate ${opts.fps} -i ${path.join(FRAMES_DIR, 'f_%06d.png')} ` +
        `-filter_complex "[0:v]fps=${step.fps},scale=${step.width}:-1:flags=lanczos,` +
        `split[a][b];[a]palettegen=max_colors=${step.colors}:stats_mode=diff[p];` +
        `[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" -loop 0 ${gif}`
      );
    }
    log(`  copy ${frames[Math.round(POSTER_TIME * opts.fps)]} -> ${poster}`);
    return;
  }

  fs.mkdirSync(outDir, { recursive: true });
  rmrf(FRAMES_DIR);
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME,
    args: [
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      '--disable-lcd-text',
      '--disable-dev-shm-usage',
      '--font-render-hinting=none',
    ],
  });

  let gifStep = null;
  try {
    const context = await browser.newContext({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      colorScheme: 'dark',
    });

    // Inject the easing library and the timeline before any page script runs,
    // so scene.html and Node share one implementation of both.
    await context.addInitScript(
      ({ easingSource, scenes }) => {
        // eslint-disable-next-line no-new-func
        window.__EASE = new Function(`return (${easingSource})();`)();
        window.__SCENES = scenes;
      },
      { easingSource: makeEasing.toString(), scenes: SCENES }
    );

    const page = await context.newPage();
    page.on('pageerror', (err) => process.stderr.write(`[page error] ${err.stack || err.message}\n`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') process.stderr.write(`[console] ${msg.text()}\n`);
    });

    await page.goto(pathToFileURL(SCENE_FILE).href, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready === true', null, { timeout: 30000 });
    await page.evaluate(([w, h]) => window.__setViewport(w, h), [opts.width, opts.height]);
    log('\nscene ready (fonts settled, window.__ready = true)');

    if (opts.scenesOnly) {
      const stillDir = path.join(outDir, 'scenes');
      fs.mkdirSync(stillDir, { recursive: true });
      log('\n--scenes-only: writing one still per scene');
      for (const sc of SCENES) {
        const t = SCENE_STILLS[sc.id];
        await page.evaluate((tt) => window.renderAt(tt), t);
        const file = path.join(stillDir, `${String(sc.index).padStart(2, '0')}-${sc.id}.png`);
        await page.screenshot({ path: file, animations: 'disabled' });
        log(`  ${path.basename(file)}  t=${t}s  ${bytes(fs.statSync(file).size)}`);
      }
      log('\n--scenes-only: done. No video was encoded.');
      return;
    }

    const times = [];
    for (let i = 0; i < total; i++) times.push(frameToTime(i, opts.fps));
    await captureFrames(page, opts, FRAMES_DIR, times);

    // Poster: copy the frame at POSTER_TIME straight out of the sequence.
    const posterIndex = Math.min(total - 1, Math.round(POSTER_TIME * opts.fps));
    fs.copyFileSync(frames[posterIndex], poster);
    log(`\nposter  : ${poster}  (frame ${posterIndex}, t=${(posterIndex / opts.fps).toFixed(2)}s)`);

    ffmpeg(mp4Args, 'mp4');
    ffmpeg(webmArgs, 'webm');

    // GIF: walk down the ladder until the file is under the ceiling.
    log('\n-- GIF --');
    for (const step of GIF_LADDER) {
      const args = [
        '-y', '-framerate', String(opts.fps), '-i', path.join(FRAMES_DIR, 'f_%06d.png'),
        '-filter_complex',
        `[0:v]fps=${step.fps},scale=${step.width}:-1:flags=lanczos,split[a][b];` +
        `[a]palettegen=max_colors=${step.colors}:stats_mode=diff[p];` +
        `[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle`,
        '-loop', '0', gif,
      ];
      ffmpeg(args, 'gif');
      const size = fs.statSync(gif).size;
      log(`  attempt width=${step.width} fps=${step.fps} colors=${step.colors} -> ${bytes(size)}`);
      if (size < GIF_MAX_BYTES) {
        gifStep = step;
        break;
      }
      log('  too large, stepping down the ladder');
    }
    if (!gifStep) {
      throw new Error('could not get the GIF under the size ceiling');
    }
    log(`  final GIF: width=${gifStep.width} fps=${gifStep.fps} colors=${gifStep.colors}`);

    await context.close();
  } finally {
    await browser.close();
    if (!opts.keepFrames) rmrf(FRAMES_DIR);
    else log(`\nframes kept in ${FRAMES_DIR}`);
  }

  log('\noutputs');
  for (const f of [mp4, webm, gif, poster]) {
    const size = fs.existsSync(f) ? fs.statSync(f).size : 0;
    log(`  ${f}  ${bytes(size)}`);
  }
}

main().catch((err) => {
  process.stderr.write(`\nrender failed: ${err.stack || err.message}\n`);
  process.exit(1);
});
