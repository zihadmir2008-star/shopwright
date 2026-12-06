#!/usr/bin/env node
/**
 * Shopwright motion — renderer.
 *
 *   node render.mjs [--fps 30] [--width 1920] [--height 1080] [--out DIR]
 *                   [--scenes-only] [--dry-run] [--gif-only]
 *                   [--gif-width 960] [--gif-height 540] [--gif-fps 15]
 *                   [--gif-max-bytes 5000000] [--gif-segment 0.6,6.2]
 *                   [--gif-hold 0.9]
 *
 * How it works
 * ------------
 * 1. A headless Chrome (the system Chrome, driven by playwright-core) opens
 *    `scene.html`.
 * 2. `scene.html` exposes `window.renderAt(tSeconds)`, a pure function of the
 *    frame time. Nothing in the page uses CSS animation, transitions or
 *    wall-clock time, so frame N always renders identically.
 * 3. For frame N the renderer calls `window.renderAt(N / fps)` and takes one
 *    screenshot. The PNG sequence is written to a scratch directory OUTSIDE the
 *    repository.
 * 4. ffmpeg (from ffmpeg-static) encodes the MP4, the WebM and the GIF, and
 *    one frame of the sequence is copied out as the poster PNG.
 * 5. The scratch directory is removed. Nothing intermediate is left behind.
 *
 * The MP4 and the WebM carry no audio stream at all: the only input is a PNG
 * sequence and `-an` is passed explicitly.
 *
 * The GIF is a separate deliverable from the video
 * ------------------------------------------------
 * The GIF is the README hero, so it has a different job from the film:
 *
 *  - it is **legible at a glance** — 960x540 instead of 320x180, and its first
 *    frame is the title card (the poster), not the first frame of the film;
 *  - it is **a short loop**, not the whole 36 seconds. At 960x540 the full
 *    sequence is tens of megabytes, which GitHub will not render. The loop
 *    opens on the title card, runs the "one sentence in" beat, and closes on
 *    the title card again, so the loop point is title-card to title-card and
 *    has no visible seam;
 *  - it is **captured natively at its own resolution**. The scene is an SVG
 *    that is scaled to fit the viewport, so a 960x540 capture is the vector
 *    artwork rendered at 960x540 — not a 1920x1080 raster scaled down, which
 *    would soften every edge and the small type.
 *
 * The GIF is built from a concat list so the held title card is a real,
 * visible frame and not a duplicate of the first body frame.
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
const GIF_FRAMES_DIR = path.join(SCRATCH, 'gif-frames');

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

/**
 * The GIF loop.
 *
 * `hold`   seconds the title card is held at the head and at the tail.
 * `body`   [start, end] in timeline seconds — the part of the film the GIF
 *          plays. It starts after the prompt field has settled and runs to the
 *          end of scene 1, where the scene fades back to ink, so the cut into
 *          the title card reads as a scene change rather than a glitch.
 */
const GIF_LOOP = {
  hold: 0.9,
  body: [0.6, 6.2],
};

/**
 * The GIF size ladder. The renderer walks down it until the file fits the
 * ceiling. The first rungs are the target the README needs — 960x540 at 15 to
 * 20 fps — and only the last rungs give up resolution.
 *
 * `keep` is the fraction of the body that is played, so a long body can be
 * trimmed before the resolution is dropped.
 */
const GIF_LADDER = [
  { width: 960, fps: 20, colors: 128, dither: 'bayer:bayer_scale=4', keep: 1.0 },
  { width: 960, fps: 15, colors: 128, dither: 'bayer:bayer_scale=4', keep: 1.0 },
  { width: 960, fps: 15, colors: 96, dither: 'bayer:bayer_scale=5', keep: 1.0 },
  { width: 960, fps: 15, colors: 96, dither: 'bayer:bayer_scale=5', keep: 0.75 },
  { width: 960, fps: 15, colors: 64, dither: 'none', keep: 0.75 },
  { width: 960, fps: 15, colors: 64, dither: 'none', keep: 0.5 },
  { width: 960, fps: 15, colors: 48, dither: 'none', keep: 0.5 },
  { width: 800, fps: 15, colors: 48, dither: 'none', keep: 0.5 },
  { width: 640, fps: 15, colors: 48, dither: 'none', keep: 0.5 },
];

/** Mean luminance below which a frame counts as "near black", on the 0-255 Y scale. */
const LUMA_FLOOR = 40;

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
    gifOnly: false,
    gifWidth: 960,
    gifHeight: 540,
    gifFps: 15,
    gifMaxBytes: 5_000_000,
    gifSegment: GIF_LOOP.body.slice(),
    gifHold: GIF_LOOP.hold,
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
      case '--gif-only': opts.gifOnly = true; break;
      case '--gif-width': opts.gifWidth = Number(need('--gif-width')); break;
      case '--gif-height': opts.gifHeight = Number(need('--gif-height')); break;
      case '--gif-fps': opts.gifFps = Number(need('--gif-fps')); break;
      case '--gif-max-bytes': opts.gifMaxBytes = Number(need('--gif-max-bytes')); break;
      case '--gif-hold': opts.gifHold = Number(need('--gif-hold')); break;
      case '--gif-segment': {
        const raw = need('--gif-segment');
        const parts = raw.split(',').map((n) => Number(n.trim()));
        if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) {
          throw new Error('--gif-segment needs two numbers: start,end');
        }
        opts.gifSegment = parts;
        break;
      }
      case '--help':
      case '-h':
        process.stdout.write(
          'usage: node render.mjs [--fps 30] [--width 1920] [--height 1080] ' +
          '[--out DIR] [--scenes-only] [--dry-run] [--keep-frames] [--gif-only] ' +
          '[--gif-width 960] [--gif-height 540] [--gif-fps 15] ' +
          '[--gif-max-bytes 5000000] [--gif-segment 0.6,6.2] [--gif-hold 0.9]\n'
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
  if (!Number.isFinite(opts.gifFps) || opts.gifFps <= 0) throw new Error('--gif-fps must be a positive number');
  if (!Number.isFinite(opts.gifWidth) || opts.gifWidth <= 0) throw new Error('--gif-width must be a positive number');
  if (!Number.isFinite(opts.gifHeight) || opts.gifHeight <= 0) throw new Error('--gif-height must be a positive number');
  if (!Number.isFinite(opts.gifMaxBytes) || opts.gifMaxBytes <= 0) throw new Error('--gif-max-bytes must be positive');
  if (opts.gifSegment[1] <= opts.gifSegment[0]) throw new Error('--gif-segment end must be after start');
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

/** ffmpeg wants forward slashes in a concat list, even on Windows. */
function ffmpegPathStr(p) {
  return p.replace(/\\/g, '/');
}

// --------------------------------------------------------------- capture
async function captureFrames(page, opts, frames, times, label = '') {
  log(`\ncapturing ${times.length} frames at ${opts.fps} fps (${opts.width}x${opts.height})${label ? ' ' + label : ''}`);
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

/**
 * Capture one still at an arbitrary time.
 */
async function captureStill(page, t, file) {
  await page.evaluate((tt) => window.renderAt(tt), t);
  await page.screenshot({ path: file, animations: 'disabled' });
  return file;
}

// -------------------------------------------------------------- gif build
/**
 * Write the concat list that makes up the GIF: the held title card, the body
 * frames, the held title card again.
 */
function writeConcatList(file, titleFrame, bodyFrames, hold, frameDuration) {
  const lines = [];
  lines.push(`file '${ffmpegPathStr(titleFrame)}'`);
  lines.push(`duration ${hold.toFixed(4)}`);
  for (const f of bodyFrames) {
    lines.push(`file '${ffmpegPathStr(f)}'`);
    lines.push(`duration ${frameDuration.toFixed(4)}`);
  }
  lines.push(`file '${ffmpegPathStr(titleFrame)}'`);
  lines.push(`duration ${hold.toFixed(4)}`);
  // The concat demuxer ignores the duration of the final entry unless the file
  // is repeated; repeat it so the tail hold is real.
  lines.push(`file '${ffmpegPathStr(titleFrame)}'`);
  fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
  return file;
}

/**
 * Encode the GIF from the captured frames.
 */
function encodeGif({ listFile, gifPath, width, height, fps, colors, dither }) {
  const args = [
    '-y', '-f', 'concat', '-safe', '0', '-i', listFile,
    '-filter_complex',
    `[0:v]fps=${fps},scale=${width}:${height}:flags=lanczos,split[a][b];` +
    `[a]palettegen=max_colors=${colors}:stats_mode=diff[p];` +
    `[b][p]paletteuse=dither=${dither}:diff_mode=rectangle`,
    '-loop', '0', gifPath,
  ];
  ffmpeg(args, 'gif');
  return fs.statSync(gifPath).size;
}

/** How many frames does this GIF actually hold? */
function gifFrameCount(gifPath) {
  const res = spawnSync(ffmpegPath, ['-hide_banner', '-i', gifPath, '-f', 'null', 'NUL'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  const text = `${res.stderr || ''}`;
  const matches = [...text.matchAll(/frame=\s*(\d+)/g)];
  if (!matches.length) return 0;
  return Number(matches[matches.length - 1][1]);
}

/**
 * Mean luminance of the frames that matter: 0, 10, the midpoint and the last.
 * Returns the numbers so the render log carries the evidence.
 */
function measureLuminance(gifPath, total) {
  const picks = [0, 10, Math.floor(total / 2), Math.max(0, total - 1)];
  const unique = [...new Set(picks)].filter((n) => n >= 0 && n < total);
  const expr = unique.map((n) => `eq(n\\,${n})`).join('+');
  const res = spawnSync(
    ffmpegPath,
    [
      '-hide_banner', '-loglevel', 'error', '-i', gifPath,
      '-vf', `select='${expr}',signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-`,
      '-f', 'null', 'NUL',
    ],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
  );
  const text = `${res.stdout || ''}${res.stderr || ''}`;
  const values = [...text.matchAll(/YAVG=([\d.]+)/g)].map((m) => Number(m[1]));
  const frames = [];
  for (let i = 0; i < unique.length && i < values.length; i++) {
    frames.push({ index: unique[i], mean: Number(values[i].toFixed(2)) });
  }
  return frames;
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
  log(`  gif         : ${opts.gifWidth}x${opts.gifHeight} @ ${opts.gifFps} fps, ` +
    `body ${opts.gifSegment[0]}s-${opts.gifSegment[1]}s, hold ${opts.gifHold}s, ` +
    `ceiling ${bytes(opts.gifMaxBytes)}`);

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
        `  ffmpeg -f concat -safe 0 -i list.txt -filter_complex ` +
        `"[0:v]fps=${step.fps},scale=${step.width}:${opts.gifHeight}:flags=lanczos,` +
        `split[a][b];[a]palettegen=max_colors=${step.colors}:stats_mode=diff[p];` +
        `[b][p]paletteuse=dither=${step.dither}:diff_mode=rectangle" -loop 0 ${gif}`
      );
    }
    log(`  copy ${frames[Math.round(POSTER_TIME * opts.fps)]} -> ${poster}`);
    return;
  }

  fs.mkdirSync(outDir, { recursive: true });
  rmrf(FRAMES_DIR);
  rmrf(GIF_FRAMES_DIR);
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  fs.mkdirSync(GIF_FRAMES_DIR, { recursive: true });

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

    if (!opts.gifOnly) {
      const times = [];
      for (let i = 0; i < total; i++) times.push(frameToTime(i, opts.fps));
      await captureFrames(page, opts, FRAMES_DIR, times);

      // Poster: copy the frame at POSTER_TIME straight out of the sequence.
      const posterIndex = Math.min(total - 1, Math.round(POSTER_TIME * opts.fps));
      fs.copyFileSync(frames[posterIndex], poster);
      log(`\nposter  : ${poster}  (frame ${posterIndex}, t=${(posterIndex / opts.fps).toFixed(2)}s)`);

      ffmpeg(mp4Args, 'mp4');
      ffmpeg(webmArgs, 'webm');
    }

    // ---------------------------------------------------------------- GIF
    // Captured natively at the GIF's own resolution. The scene is an SVG that
    // is scaled to fit the viewport, so this is the vector artwork rendered at
    // 960x540 rather than a downscaled raster.
    log('\n-- GIF --');
    await page.setViewportSize({ width: opts.gifWidth, height: opts.gifHeight });
    await page.evaluate(
      ([w, h]) => window.__setViewport(w, h),
      [opts.gifWidth, opts.gifHeight]
    );

    const bodyTimes = [];
    const bodySpan = opts.gifSegment[1] - opts.gifSegment[0];
    const bodyCount = Math.max(1, Math.round(bodySpan * opts.gifFps));
    for (let i = 0; i < bodyCount; i++) {
      bodyTimes.push(opts.gifSegment[0] + i / opts.gifFps);
    }
    await captureFrames(
      page,
      { fps: opts.gifFps, width: opts.gifWidth, height: opts.gifHeight },
      GIF_FRAMES_DIR,
      bodyTimes,
      '(gif body)'
    );

    const gifTitle = path.join(GIF_FRAMES_DIR, 'title.png');
    await captureStill(page, POSTER_TIME, gifTitle);
    log(`  title card captured at t=${POSTER_TIME}s -> ${gifTitle}`);

    const bodyFiles = bodyTimes.map((_, i) => path.join(GIF_FRAMES_DIR, `f_${pad(i)}.png`));
    const listFile = path.join(SCRATCH, 'gif-list.txt');

    for (const step of GIF_LADDER) {
      const keep = Math.max(1, Math.round(bodyFiles.length * step.keep));
      const kept = bodyFiles.slice(0, keep);
      writeConcatList(listFile, gifTitle, kept, opts.gifHold, 1 / step.fps);
      const size = encodeGif({
        listFile,
        gifPath: gif,
        width: step.width,
        height: opts.gifHeight,
        fps: step.fps,
        colors: step.colors,
        dither: step.dither,
      });
      log(
        `  attempt width=${step.width} fps=${step.fps} colors=${step.colors} ` +
        `dither=${step.dither} keep=${(step.keep * 100).toFixed(0)}% -> ${bytes(size)}`
      );
      if (size < opts.gifMaxBytes) {
        gifStep = { ...step, keep: step.keep, size };
        break;
      }
      log('  too large, stepping down the ladder');
    }
    if (!gifStep) {
      throw new Error('could not get the GIF under the size ceiling');
    }
    log(
      `  final GIF: width=${gifStep.width} fps=${gifStep.fps} colors=${gifStep.colors} ` +
      `keep=${(gifStep.keep * 100).toFixed(0)}% -> ${bytes(gifStep.size)}`
    );

    // --------------------------------------------------------- evidence
    const gifFrames = gifFrameCount(gif);
    log(`\n  gif frames: ${gifFrames}`);
    const luma = measureLuminance(gif, gifFrames);
    log('  mean luminance of the sampled frames (0-255, fail below ' + LUMA_FLOOR + '):');
    let worst = Infinity;
    for (const f of luma) {
      log(`    frame ${String(f.index).padStart(4)}  YAVG=${f.mean.toFixed(2)}`);
      worst = Math.min(worst, f.mean);
    }
    if (luma.length === 0) {
      log('    (no frames could be measured)');
    } else if (worst < LUMA_FLOOR) {
      throw new Error(`GIF frame luminance ${worst.toFixed(2)} is below the floor ${LUMA_FLOOR}`);
    } else {
      log(`    worst sampled frame: ${worst.toFixed(2)} — above the floor ${LUMA_FLOOR}`);
    }

    await context.close();
  } finally {
    await browser.close();
    if (!opts.keepFrames) {
      rmrf(FRAMES_DIR);
      rmrf(GIF_FRAMES_DIR);
    } else {
      log(`\nframes kept in ${FRAMES_DIR}`);
    }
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
