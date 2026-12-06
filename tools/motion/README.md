# Shopwright — motion explainer

Source for the Shopwright explainer video: `docs/media/motion/shopwright-motion.{mp4,webm,gif}`
plus `shopwright-motion-poster.png` and `alt-text.md`.

Everything in the video is generated from code. There are no screenshots, no stock
footage, no third-party logos and no audio.

---

## Render it

```bash
cd tools/motion
npm install
npm run render
```

That single command captures every frame, encodes the MP4, the WebM and the GIF,
and writes the poster PNG into `docs/media/motion/`.

### Flags

| Flag | Default | Meaning |
|---|---|---|
| `--fps <n>` | `30` | Frame rate. Frame count is always `duration x fps`. |
| `--width <n>` | `1920` | Output width in pixels. |
| `--height <n>` | `1080` | Output height in pixels. |
| `--out <dir>` | `docs/media/motion` | Where the outputs are written. |
| `--scenes-only` | off | Write one still per scene to `<out>/scenes/` and skip video encoding. |
| `--dry-run` | off | Print the plan and the exact ffmpeg commands, then exit. |
| `--keep-frames` | off | Keep the PNG sequence instead of deleting it. |

Examples:

```bash
node render.mjs --dry-run
node render.mjs --scenes-only
node render.mjs --fps 24 --out ..\..\docs\media\motion
```

### Dependencies

| Package | Why |
|---|---|
| `playwright-core` | Drives the **system** Chrome. It does not download a browser, so there is no `playwright install` step. |
| `ffmpeg-static` | Supplies the ffmpeg binary used for encoding. The path comes from `require('ffmpeg-static')`. |

`tools/motion/package.json` is private and independent of the repository root
package, so rendering never touches the root dependency set.

**npm 11 note.** npm 11 blocks dependency install scripts by default and prints a
warning for `ffmpeg-static`. In this repository the binary was still fetched
(`node_modules/ffmpeg-static/ffmpeg.exe`, 82,797,568 bytes) and
`ffmpeg -version` reports **ffmpeg version 6.1.1-essentials_build-www.gyan.dev**
with `libx264`, `libvpx-vp9` and `gif` encoders available. If the binary is ever
missing, run:

```bash
npm install --ignore-scripts=false
```

or fetch the binary manually and point `FFMPEG_PATH` at it.

### Browser

Chrome must be installed at
`C:\Program Files\Google\Chrome\Application\chrome.exe`. The path is a constant
at the top of `render.mjs`; change it there if Chrome lives elsewhere.

---

## The determinism contract

This is the constraint the whole renderer is built around.

**Every pixel is a pure function of the frame time `t`.** `scene.html` exposes:

```js
window.renderAt(tSeconds)   // sets every animated element's state from t
```

There is **no** CSS animation, no CSS transition, no `setTimeout`, no
`requestAnimationFrame` loop and no wall-clock read anywhere in the scene. The
renderer calls `window.renderAt(N / fps)` and then takes one screenshot, so
frame *N* always renders identically. Rendering the video twice produces the
same video.

Before the first capture the renderer waits for `document.fonts.ready` and for
the scene's own `window.__ready` flag, which is only set after the fonts have
settled and the scene has measured its own text advances. No frame is captured
before that.

### Easing library

The easing functions live in `timeline.mjs` inside `makeEasing()`. `render.mjs`
injects that one implementation into the page with `context.addInitScript`, so
Node and the browser can never disagree about a curve and `scene.html` does not
carry a second copy.

| Function | Use |
|---|---|
| `easeInOutCubic` | The workhorse. Symmetric, no overshoot. Position changes. |
| `easeOutCubic` | Decelerating fade and settle. |
| `easeOutQuint` | Slower decelerating settle, for large surfaces. |
| `easeOutExpo` | Fast start, long tail. Glows and sweeps. |
| `easeOutBack` | Entrance with a small overshoot. Cards, nodes, the mark. |
| `spring` | Damped harmonic step response (w0 = 14, zeta = 0.5). ~16% overshoot, settled by ~0.57 of its own duration, so a bounce never runs past ~0.6 s. |
| `at(t, start, dur)` | Progress of an animation that starts at `start` and lasts `dur`. |
| `stagger(t, start, step, dur, i)` | Progress of item *i* of a staggered sequence. |

Timing rhythm: transitions are roughly 0.4 s, staggers are 0.16 s, and nothing
moves linearly.

---

## The timeline

36 seconds, 30 fps, 1080 frames. Six scenes, cross-faded over a 0.25 s window
so no transition is a hard cut.

| # | Scene | In | Out | What happens | Caption |
|---|---|---|---|---|---|
| 1 | `brief` | 0.0 | 6.2 | A store request types itself character by character in a terminal field, then three inferred tokens resolve under it. | One sentence in. Everything else inferred. |
| 2 | `pipeline` | 6.2 | 13.4 | The 20 modules of the workflow light up and link in sequence as a serpentine graph. | Twenty modules, in order, from discovery to QA. |
| 3 | `tokens` | 13.4 | 20.4 | Four design tokens (colour, type, spacing, radius) fly out of the left column and resolve into an abstract storefront wireframe. | A handful of tokens bloom into a whole storefront. |
| 4 | `security` | 20.4 | 26.6 | A shield draws itself, then six checklist rows tick one by one. The last row resolves to **not verified** and takes focus. | Every line is verified — or reported as unverified. |
| 5 | `data` | 26.6 | 31.6 | Five tables on the left, five roles on the right, thirteen permission links drawn between them. | Row-level rules decide who reads and who writes. |
| 6 | `title` | 31.6 | 36.0 | The mark, the wordmark and the closing line, then a clean fade to ink. | Built from code. Verified before it is claimed. |

Every beat time lives in `SCENES[].beats` in `timeline.mjs`, **relative to that
scene's own `start`**. `validateTimeline()` runs at the start of every render and
throws if a beat falls outside its scene — a beat that is too late silently
produces an empty scene, which is exactly the failure that is easy to miss.

### Scene 2 module order

`discovery, brand, IA, catalogue, cart, checkout, payments, inventory, accounts,
admin, content, SEO, performance, accessibility, i18n, analytics, email, legal,
deploy, QA` — the stage names the skill actually uses.

---

## Style

The palette is taken from the project's own brand assets
(`shopwright/references/design-system-playbook.md`, `docs/media/logo.svg`,
`docs/media/hero-banner.svg`):

| Token | Value | Use |
|---|---|---|
| ink | `#1c1917` → `#43362a` | Background gradient |
| accent | `#f59e0b` / `#fbbf24` / `#b45309` | The one accent: links, active nodes, the CTA, the wordmark |
| paper | `#fafaf9` / `#e7e5e4` | Primary text |
| muted | `#a8a29e` / `#78716c` | Secondary text, labels |

Display type is Georgia (as in `hero-banner.svg`), UI type is Segoe UI/Verdana,
and the prompt field and identifiers are Consolas.

Accessibility: the video is silent, there is no flashing or strobing, the only
repeated motion is a slow glow drift and a soft caret breathing, and every scene
carries a high-contrast caption. A safe margin of at least 96 px is kept on all
four sides.

---

## Output

| File | Encoding |
|---|---|
| `shopwright-motion.mp4` | H.264 High, `yuv420p`, 1920x1080, 30 fps, `+faststart`. Plays in Chrome, Safari and QuickTime. |
| `shopwright-motion.webm` | VP9, `yuv420p`, 1920x1080, 30 fps. |
| `shopwright-motion.gif` | Looping, optimised palette. See the note below. |
| `shopwright-motion-poster.png` | A single 1920x1080 still from the title card. |

Both video files are **silent**: the only input is a PNG sequence and `-an` is
passed to ffmpeg explicitly, so neither container carries an audio stream.

The GIF is produced with a two-pass palette (`palettegen` + `paletteuse`) and the
renderer walks down a ladder of sizes until the file is under 2 MB:

| Width | Frame rate | Colours |
|---|---|---|
| 960 | 20 | 192 |
| 960 | 15 | 160 |
| 800 | 12 | 128 |
| 640 | 10 | 96 |

The GIF settings actually used for the committed file are recorded below.

**Actual GIF settings used: see `docs/media/motion/alt-text.md` and the render
log for the file that shipped.**

### Scratch space

The PNG sequence is written to
`../.tooling/motion-check/frames` — deliberately **outside** the repository —
and deleted when the render finishes. Pass `--keep-frames` to keep it for
inspection. `tools/motion/node_modules` is ignored via `tools/motion/.gitignore`.

---

## File map

```
tools/motion/
├── package.json     private, type: module, "render": "node render.mjs"
├── README.md        this file
├── render.mjs       entry point: capture -> encode -> poster -> cleanup
├── timeline.mjs     scenes, beats, easing library, time <-> frame mapping
├── scene.html       the SVG scene and window.renderAt(t)
└── .gitignore       node_modules/
```
