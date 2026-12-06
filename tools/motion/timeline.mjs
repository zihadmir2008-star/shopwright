/**
 * Shopwright motion — timeline and easing library.
 *
 * This module is the single source of truth for:
 *   1. the scene list (order, start/end times, labels, captions),
 *   2. the per-scene beat times,
 *   3. the easing functions used by `scene.html`,
 *   4. the time <-> frame mapping used by the renderer.
 *
 * `scene.html` does NOT own a copy of the easing library. `render.mjs`
 * injects `makeEasing()` into the page (see `page.addInitScript`), so the
 * browser and Node agree on exactly one implementation.
 *
 * Determinism contract
 * --------------------
 * Every visual quantity in the video is a pure function of a frame time `t`
 * (seconds). No CSS animation, no transition, no timer, no wall-clock read
 * ever influences a pixel. Rendering frame N twice produces byte-identical
 * output, and rendering the whole video twice produces identical video.
 */

/** Default output geometry. */
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const FPS = 30;

/** Total duration in seconds. 36 s x 30 fps = 1080 frames. */
export const DURATION = 36;

/**
 * Cross-fade half-window, in seconds. Scene N fades out over
 * [end - XF, end + XF] while scene N+1 fades in over the same window.
 */
export const XFADE = 0.25;

/**
 * The six scenes.
 *
 * `beats` holds the named moment inside the scene where a thing happens.
 * Keeping them here (rather than inline in the HTML) means the storyboard can
 * be read in one place and the timings cannot drift between the renderer and
 * the scene.
 *
 * IMPORTANT: every value in `beats` is RELATIVE to the scene's own `start`.
 * The scene update functions run on `lt = t - scene.start`, so an absolute
 * timestamp here would push an animation past the end of its scene. A
 * validation pass at the bottom of this file enforces that.
 */
export const SCENES = [
  {
    id: 'brief',
    index: 1,
    start: 0.0,
    end: 6.2,
    label: '01 — THE BRIEF',
    caption: 'One sentence in. Everything else inferred.',
    beats: {
      field: 0.5,      // the prompt field settles
      typing: 0.9,     // first character appears
      typeRate: 0.075, // seconds per character
      chips: 4.6,      // inferred tokens resolve
    },
  },
  {
    id: 'pipeline',
    index: 2,
    start: 6.2,
    end: 13.4,
    label: '02 — THE PIPELINE',
    caption: 'Twenty modules, in order, from discovery to QA.',
    beats: {
      first: 0.7,      // first node lands        (t = 6.9)
      stagger: 0.16,   // delay between nodes
      nodeDur: 0.45,   // node entrance duration
      linkDelay: 0.26, // link starts this long after its node
      linkDur: 0.3,    // link draw duration
      meta: 4.6,       // "13 steps / 20 modules" summary (t = 10.8)
    },
  },
  {
    id: 'tokens',
    index: 3,
    start: 13.4,
    end: 20.4,
    label: '03 — THE DESIGN SYSTEM',
    caption: 'A handful of tokens bloom into a whole storefront.',
    beats: {
      frame: 0.3,      // the wireframe frame appears (t = 13.7)
      chips: 0.4,      // the four token chips arrive (t = 13.8)
      chipStagger: 0.12,
      chipDur: 0.45,
      // one bloom per token: colour, type, spacing, radius
      // (t = 14.6, 15.3, 16.0, 16.7)
      blooms: [1.2, 1.9, 2.6, 3.3],
      bloomDur: 0.55,
    },
  },
  {
    id: 'security',
    index: 4,
    start: 20.4,
    end: 26.6,
    label: '04 — THE SECURITY GATE',
    caption: 'Every line is verified — or reported as unverified.',
    beats: {
      shield: 0.3,     // shield outline draws (t = 20.7)
      shieldDur: 0.8,
      lock: 0.9,       // lock mark draws (t = 21.3)
      rows: 0.9,       // first checklist row ticks (t = 21.3)
      rowStagger: 0.52,
      rowDur: 0.4,
      focus: 4.6,      // the honesty beat: the unverified row takes focus (t = 25.0)
      focusDur: 0.5,
    },
  },
  {
    id: 'data',
    index: 5,
    start: 26.6,
    end: 31.6,
    label: '05 — DATA & ROLES',
    caption: 'Row-level rules decide who reads and who writes.',
    beats: {
      tables: 0.3,     // tables arrive (t = 26.9)
      tableStagger: 0.12,
      tableDur: 0.45,
      roles: 1.0,      // role nodes arrive (t = 27.6)
      roleStagger: 0.1,
      roleDur: 0.4,
      links: 1.9,      // permission links draw (t = 28.5)
      linkStagger: 0.16,
      linkDur: 0.32,
      legend: 4.2,     // legend appears (t = 30.8)
    },
  },
  {
    id: 'title',
    index: 6,
    start: 31.6,
    end: 36.0,
    label: '06 — SHOPWRIGHT',
    caption: 'Built from code. Verified before it is claimed.',
    beats: {
      mark: 0.3,       // the mark scales in (t = 31.9)
      word: 0.8,       // first letter of the wordmark (t = 32.4)
      letterStagger: 0.045,
      rule: 1.9,       // the accent rule under the wordmark (t = 33.5)
      tagline: 2.0,    // the closing line (t = 33.6)
      fadeOut: 3.3,    // fade to ink (t = 34.9)
      fadeDur: 1.1,
    },
  },
];

/**
 * The easing library.
 *
 * `render.mjs` ships this function's source into the browser, so `scene.html`
 * and any future tool share one implementation.
 *
 *   easeInOutCubic — the workhorse. Symmetric, no overshoot. Used for
 *                    position changes that should feel mechanical.
 *   easeOutCubic   — decelerating fade/settle.
 *   easeOutQuint   — slower decelerating settle, for large surfaces.
 *   easeOutExpo    — very fast start, long tail. Used for glows.
 *   easeOutBack    — entrance with a small overshoot. Used for cards/nodes.
 *   spring         — damped harmonic approximation. Overshoots once and
 *                    settles; bounded to roughly 0.55 of its own duration so
 *                    it never reads as a long bounce.
 */
export function makeEasing() {
  const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  const easeInCubic = (t) => t * t * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutQuint = (t) => 1 - Math.pow(1 - t, 5);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  /**
   * Damped harmonic step response (closed form, no integration step error).
   * w0 = 14 rad/s, zeta = 0.5 -> ~16% overshoot, settled by ~0.57 of the
   * normalised duration.
   */
  const spring = (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const w0 = 14;
    const zeta = 0.5;
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  };

  /** Progress of an animation that starts at `start` and lasts `dur`. */
  const at = (t, start, dur) => clamp((t - start) / (dur > 0 ? dur : 1e-6));

  /** Progress of the `index`-th item of a staggered sequence. */
  const stagger = (t, start, step, dur, index) =>
    clamp((t - start - step * index) / (dur > 0 ? dur : 1e-6));

  return {
    clamp,
    lerp,
    easeInCubic,
    easeOutCubic,
    easeInOutCubic,
    easeOutQuint,
    easeOutExpo,
    easeOutBack,
    spring,
    at,
    stagger,
  };
}

/** Frame index -> time in seconds. Frame 0 is t = 0. */
export const frameToTime = (frame, fps = FPS) => frame / fps;

/** Time in seconds -> frame index (rounded to the nearest frame). */
export const timeToFrame = (t, fps = FPS) => Math.round(t * fps);

/** Total number of frames in the video. */
export const frameCount = (fps = FPS, duration = DURATION) => Math.round(duration * fps);

/**
 * Cross-fade opacity of a scene at time `t`.
 *
 * A scene is fully visible between `start + XFADE` and `end - XFADE`, ramps
 * down over the XFADE window at either end, and never exceeds 1.
 */
export function sceneAlpha(scene, t, xfade = XFADE) {
  const rise = clamp01((t - (scene.start - xfade)) / (2 * xfade));
  const fall = clamp01((scene.end + xfade - t) / (2 * xfade));
  return Math.min(rise, fall);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Look up a scene by id. */
export const sceneById = (id) => SCENES.find((s) => s.id === id);

/**
 * Guard against a beat that falls outside its own scene. A beat that is too
 * late silently produces an empty scene (nothing ever animates), which is
 * exactly the kind of failure that is easy to miss, so it is an error here.
 */
export function validateTimeline(scenes = SCENES) {
  const problems = [];
  for (const sc of scenes) {
    const span = sc.end - sc.start;
    const check = (name, value) => {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        problems.push(`${sc.id}.${name} is not a finite number`);
      } else if (value < 0 || value > span) {
        problems.push(`${sc.id}.${name} = ${value} is outside the scene (0..${span})`);
      }
    };
    for (const [name, value] of Object.entries(sc.beats)) {
      if (Array.isArray(value)) value.forEach((v, i) => check(`${name}[${i}]`, v));
      else if (name !== 'typeRate' && name !== 'stagger' && name !== 'rowStagger' &&
               name !== 'chipStagger' && name !== 'letterStagger' && name !== 'linkStagger') {
        check(name, value);
      }
    }
  }
  if (problems.length) {
    throw new Error(`timeline validation failed:\n  - ${problems.join('\n  - ')}`);
  }
  return true;
}
