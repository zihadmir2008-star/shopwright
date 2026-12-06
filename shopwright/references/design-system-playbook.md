# Design System Playbook

You are turning **one sentence** into a brand and a design system that the whole site obeys. This document is the procedure. Do not skip to styling: the order here (positioning → archetype → palette → type → scale → tokens) exists because every later decision depends on the earlier one.

**Output**: one token source (`app/globals.css`), one component variant vocabulary, and one artifact rendered from `templates/design-system-template.md`. If a color, size or radius appears anywhere in the codebase and is not a token, it is a defect.

**Stack contract** (do not change): Next.js App Router at the current stable release, React at the current stable release, TypeScript strict, Tailwind CSS at the current stable release with CSS-first tokens via `@theme` in `app/globals.css`, shadcn/ui primitives, `motion` for animation, `lucide-react` icons. Resolve the exact versions with `npm view <package> version` and pin them in the lockfile — never in this document.

**Dependency rule**: never write a version number into a command, a doc or a lockfile comment. Install the latest stable release of each package and let the lockfile pin it. Before using any API you are not certain of, read the current official documentation for that package and confirm the signature — do not recall it from memory.

---

## Part 1 — Read the sentence (60 seconds)

Extract five inputs before touching color. If the sentence is silent on a field, choose the default in the right-hand column and write it into `docs/project-brief.md`.

| Input | How to infer it | Default when silent |
|---|---|---|
| Industry | The object being sold or served | `ecommerce & retail` |
| Audience | The actor and their sophistication | Consumer, mixed device, moderate price sensitivity |
| Price tier | The modifier ("premium", "budget", "handmade", "enterprise") | Mid-market |
| Register | The tone implied by the tier and industry | Clean, product-first, restrained |
| Primary action | The one verb that defines success | `add to cart` (commerce), `start trial` (SaaS), `request quote` (services) |

**Decision rule — register follows price tier, not industry.** A luxury brand and a budget brand in the same industry must not share a design register. Do not build a luxury site that "looks like a template".

| Price tier | Design consequences |
|---|---|
| Luxury | Large imagery, wide whitespace, high-contrast type, one accent, no discount language, slow restrained motion |
| Premium | The luxury rules with one additional proof layer: materials, spec table, guarantee |
| Mid-market | Clear pricing, visible stock state, comparison cues, denser grid |
| Mass-market | Prominent price, urgency, coupons, bright accent, dense grid, fast motion |
| Subscription | Number-first layout, plan comparison, feature matrix, trial CTA, minimal ornament |

→ Classification detail and the 20 archetypes live in `references/industry-archetypes.md`. Read it once; it routes you to the right blueprint and already fixes the motion personality and responsive rules per archetype.

---

## Part 2 — Archetype → visual traits

Pick the archetype that matches the register from Part 1, then take the traits. When two archetypes apply, take the **object** archetype for visual traits and the **transaction** archetype for commerce mechanics (see `references/industry-archetypes.md` §B4).

### 2.1 Traits table

| Archetype | Surface | Color strategy | Type voice | Shape |
|---|---|---|---|---|
| Premium / luxury | Near-monochrome base, full-bleed imagery, hairline rules | Neutral ramp at low chroma + one saturated accent (≤5% of surface) | High-contrast serif display + neutral sans body | Sharp or slightly soft (4–16 px), generous radii only on media |
| Artisan | Paper-warm neutrals, visible texture, uneven grid | Warm low-chroma neutrals + one earthy accent | Characterful serif or humanist sans, tight tracking on display | Small radii (2–8 px), rules instead of shadows |
| Mass-market | Bright, clean, high-density product grid | Neutral + high-chroma accent, saturated CTAs | One sans family, tight leading, large numerals | Uniform 8–12 px radii, soft shadows |
| Clinical / tech | Flat surfaces, thin borders, data-dense | Cool neutral + single cool accent, dark mode first | One grotesque for UI + monospace for values | 6–8 px radii, almost no shadow, 1 px borders |
| Playful | Bold color blocks, overlapping shapes | Two saturated hues + high-chroma neutrals | Rounded geometric sans, big sizes | Large radii (16–24 px), chunky shadows, stickers |
| Trustworthy finance | Number-first, dense tables, restrained color | Cool slate neutrals + green/red only for deltas | Sans for UI + tabular numerals + mono for IDs | 4–8 px radii, hairlines, no blur |
| Warm hospitality | Dark, atmospheric, photographic | Deep warm charcoal + one warm accent (candle/terracotta) | Serif display with generous leading | Soft radii (12–20 px), soft edge light |

### 2.2 Signature device table

Each archetype gets **one** recognizable device repeated across pages. That repetition is what makes a site look designed rather than assembled.

| Archetype | Signature device | Anti-pattern to avoid |
|---|---|---|
| Premium / luxury | Split editorial hero: full-bleed image + typographic panel | Centered headline over a busy gradient |
| Artisan | Hand-set specimen block with irregular baseline | Perfectly aligned three-column icon grid |
| Mass-market | Persistent price + stock chip on every card | Price only on hover |
| Clinical / tech | Live data strip with monospace values | Fake dashboard screenshots |
| Playful | Sticker badges and rotated labels | Confetti, emoji as iconography |
| Trustworthy finance | Tabular number row with signed deltas | Big friendly illustrations |
| Warm hospitality | Menu/availability block with hours | Carousel before the menu |

---

## Part 3 — Palette derivation (OKLCH)

### 3.1 Why OKLCH

Derive in OKLCH, not HSL. In OKLCH, **L (lightness 0–1)** is perceptually uniform, **C (chroma 0–0.4)** is saturation, **H (hue 0–360)** is hue. Equal L steps look like equal steps. Deriving in HSL produces muddy tints and neon mid-tones that fail contrast at both ends.

### 3.2 Choose the brand hue anchor

Pick **one** hue for the brand ramp and **one** for the accent ramp. Anchor the mid steps (400–700) to the anchor within ±6°; allow tints (50–200) to drift warmer and shades (800–950) to drift deeper, up to ±30° — that drift is what produces a material-like ramp instead of a flat tint ladder.

| Anchor hue | Reads as | Typical fits |
|---|---|---|
| 20–35 | Oxblood, brick, terracotta | Luxury, hospitality, editorial, food |
| 35–55 | Cognac, tobacco, leather | Footwear, heritage, craft goods |
| 60–90 | Brass, olive, sand | Premium retail, heritage, wellness |
| 140–165 | Forest, emerald, clinic green | Outdoor, organic, health, finance (growth) |
| 200–230 | Petrol, teal, marine | Travel, hardware, B2B, trust |
| 250–280 | Indigo, ink blue | Tech, enterprise, SaaS |
| 300–330 | Plum, aubergine | Beauty, editorial, premium fragrance |
| 340–360 | Claret, rose | Beauty, fashion, editorial |

Do **not** pick 250–280 without a non-UI reason: it is the default look of most generated sites and reads as "generic SaaS" in a commerce context. Reserve it for genuinely technical buyers.

### 3.3 Build the ramps

For each of `brand`, `accent`, `neutral`, generate 11 steps (50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950). Set L and C per step:

| Step | L | C ceiling | Role |
|---|---|---|---|
| 50 | 0.97 | 0.015 | Tinted background, hover wash |
| 100 | 0.94 | 0.045 | Selected row, soft chip |
| 200 | 0.88 | 0.055 | Border on tinted surface |
| 300 | 0.80 | 0.090 | Disabled fill, decorative rule |
| 400 | 0.74 | 0.130 | Decorative accent, illustration |
| 500 | 0.66 | 0.130 | Hover state for fills |
| 600 | 0.54 | 0.125 | **Primary fill, links, focus ring** |
| 700 | 0.45 | 0.110 | Primary fill hover, active text |
| 800 | 0.40 | 0.090 | Dark surface, footer |
| 900 | 0.35 | 0.075 | Dark surface hover, deep text |
| 950 | 0.24 | 0.050 | Near-black ink, darkest surface |

**Chroma ceiling by lightness** (derived from the ramp above — exceeding it is what produces mud or neon):

- L > 0.95 → C ≤ 0.015. Any more and a tint looks stained.
- 0.88 < L ≤ 0.95 → C ≤ 0.045.
- 0.50 ≤ L ≤ 0.88 → C ≤ 0.130. This is the only band where saturation is expressive.
- 0.35 < L < 0.50 → C ≤ 0.090. Deep tones read as dirt below this.
- L ≤ 0.35 → C ≤ 0.050.

**The neutral ramp is a hue, not a color.** Give it the brand's temperature (warm = H 60–90, cool = H 240–260) and hold C ≤ 0.04. A pure-gray neutral next to a warm brand looks dirty; a warm neutral next to a cool brand looks muddy.

### 3.4 One accent, one supporting

- **Accent** — the single saturated hue. It marks the thing you most want the eye to find: the primary CTA, the active filter, the price, the key statistic. Budget **≤ 5% of the visible surface area**. If more than one thing on a screen is accent-colored, nothing is.
- **Supporting** — a desaturated counterweight (usually the neutral ramp at mid steps, or a second very-low-chroma hue). It carries surfaces, borders, secondary text, and chart series 2+.
- **Everything else** is ink on paper. A premium page should be 80–90% neutral by area.

Rule of thumb: on any single screen, count the accent-colored elements. One CTA, one active state, one emphasis = 3. More than 5 means the accent has stopped being an accent.

### 3.5 Avoiding muddy and over-saturated results

| Failure | Cause | Fix |
|---|---|---|
| Muddy mid-tone (grey-brown) | Two hues within ~30° at similar L | Separate by L ≥ 0.08 or rotate one hue ≥ 35° |
| Neon mid-tone | C > 0.14 at mid L | Cap C at the table in 3.3 |
| Stained white | Tint with C > 0.015 at L > 0.95 | Drop C, keep the hue in the border only |
| Dirty dark mode | Same hue reused with C at full value in dark | Reduce C by ~40% for dark surfaces, raise L |
| Two-brand look | Accent and brand hue within 40° | Rotate accent ≥ 60° from brand anchor, or make accent the neutral's metallic tone |
| Incoherent grid of cards | Each card picks its own hue | One accent + one supporting, applied globally |

### 3.6 Worked example — premium footwear

Brief: *"Build a premium shoe-selling website."* → industry: shoes & footwear (archetype 3) + ecommerce (archetype 1); tier: luxury; audience: 25–45, quality-focused, high consideration.

**Hue anchors**: brand = cognac, H 50 (steps 400–700 sit at H 42–54); accent = brass, H 82; neutral = warm sand, H 75–85.

| Ramp | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **brand** (cognac) | `#FDF6F0` | `#F8E9DB` | `#F0D0B4` | `#E4B189` | `#D58B58` | `#C06A33` | `#A65226` | `#883F20` | `#6E3420` | `#5B2C1C` | `#32160E` |
| **accent** (brass) | `#FCF8EC` | `#F6EBCB` | `#EBD699` | `#DDBE64` | `#CFA63C` | `#B98A22` | `#966C17` | `#755213` | `#5C4214` | `#4A3612` | `#2C1F08` |
| **neutral** (sand) | `#FAF8F4` | `#F4F0E8` | `#E8E0D2` | `#D8CCB8` | `#B9A992` | `#9A8A73` | `#7C6D59` | `#635647` | `#4E443A` | `#3E372F` | `#211E1A` |

**Measured OKLCH** (computed, not estimated):

| Hex | L | C | H |
|---|---|---|---|
| `#FDF6F0` (brand-50) | 0.977 | 0.011 | 63 |
| `#F0D0B4` (brand-200) | 0.877 | 0.052 | 63 |
| `#C06A33` (brand-500) | 0.613 | 0.129 | 51 |
| `#A65226` (brand-600) | 0.535 | 0.125 | 46 |
| `#883F20` (brand-700) | 0.457 | 0.109 | 42 |
| `#32160E` (brand-950) | 0.239 | 0.048 | 37 |
| `#CFA63C` (accent-400) | 0.744 | 0.130 | 87 |
| `#B98A22` (accent-500) | 0.662 | 0.126 | 82 |
| `#FAF8F4` (neutral-50) | 0.980 | 0.006 | 85 |
| `#635647` (neutral-700) | 0.462 | 0.029 | 71 |
| `#211E1A` (neutral-950) | 0.237 | 0.009 | 75 |

Note the deliberate drift: tints warm toward H 63, shades deepen toward H 37. That drift is the ramp reading as leather and brass rather than as a tint ladder.

**Contrast math.** Relative luminance of a sRGB color:

```
for each channel c in {R,G,B} normalised to 0..1:
  c_lin = c / 12.92                       if c <= 0.04045
  c_lin = ((c + 0.055) / 1.055) ^ 2.4     otherwise
L = 0.2126 * R_lin + 0.7152 * G_lin + 0.0722 * B_lin
contrast(a, b) = (L_lighter + 0.05) / (L_darker + 0.05)
```

Worked for `brand-600` `#A65226` on white:

| Channel | Raw | Linearised | Weight | Contribution |
|---|---|---|---|---|
| R | 0.6510 | 0.3813 | 0.2126 | 0.08107 |
| G | 0.3216 | 0.0844 | 0.7152 | 0.06036 |
| B | 0.1490 | 0.0194 | 0.0722 | 0.00140 |
| **Total L** | | | | **0.1428** |

`contrast = (1.0000 + 0.05) / (0.1428 + 0.05) = 1.0500 / 0.1928 = 5.45 : 1`

**Verified contrast matrix** (all values measured, not estimated):

| Foreground | Background | Ratio | Verdict |
|---|---|---|---|
| `#211E1A` neutral-950 | `#FFFFFF` | 16.60:1 | AAA body text |
| `#FAF8F4` neutral-50 | `#211E1A` neutral-950 | 15.65:1 | AAA (dark mode) |
| `#635647` neutral-700 | `#FAF8F4` neutral-50 | 6.71:1 | AAA body text |
| `#7C6D59` neutral-600 | `#FAF8F4` neutral-50 | 4.73:1 | AA body text (minimum) |
| `#A65226` brand-600 | `#FFFFFF` | 5.45:1 | AA body text — use for links and primary fills |
| `#FFFFFF` | `#A65226` brand-600 | 5.45:1 | AA — primary button label |
| `#883F20` brand-700 | `#FFFFFF` | 7.56:1 | AAA — primary button hover |
| `#CFA63C` accent-400 | `#211E1A` neutral-950 | 7.25:1 | AAA — accent text on dark |
| `#C06A33` brand-500 | `#FFFFFF` | 3.92:1 | Large text / UI only — **not** body copy |
| `#D58B58` brand-400 | `#FFFFFF` | 2.74:1 | Decorative only |

**Rules that fall out of the matrix**

1. Primary button = `brand-600` fill with `#FFFFFF` label (5.45:1). Hover = `brand-700` (7.56:1).
2. Link text = `brand-600` on paper (5.13:1 on neutral-50). Never `brand-500` — 3.70:1 fails for body copy.
3. Muted text = `neutral-700` (6.71:1). `neutral-600` (4.73:1) is the floor for tertiary text only.
4. Accent appears as a **fill or a rule**, not as small text on paper. `accent-400` on light paper is 2.74:1 and fails; on ink-950 it is 7.25:1 and passes.
5. Borders are decorative: `neutral-200` on white is 1.31:1. That is legal **only** because the border never carries meaning. A border that marks a selected state must reach 3:1 on its own — use `brand-600` or a 2 px accent rule.
6. Dark mode inverts the ramp, it does not reuse it: the brand ramp shifts up in L and down in C so cognac does not turn orange-brown on ink.

### 3.7 Semantic token mapping

Never use a raw ramp step in a component. Map ramps to semantics once, in CSS:

| Semantic token | Light source | Dark source |
|---|---|---|
| `background` / `foreground` | neutral-50 / neutral-950 | neutral-950 / neutral-50 |
| `card` / `card-foreground` | `#FFFFFF` / neutral-950 | neutral-900 / neutral-50 |
| `muted` / `muted-foreground` | neutral-100 / neutral-700 | neutral-800 / neutral-300 |
| `primary` / `primary-foreground` | brand-600 / `#FFFFFF` | brand-500 / neutral-950 |
| `secondary` / `secondary-foreground` | neutral-100 / neutral-900 | neutral-800 / neutral-100 |
| `accent` / `accent-foreground` | brand-100 / brand-900 | brand-900 / brand-100 |
| `ring` | brand-600 | accent-400 |
| `border` / `input` | neutral-200 | neutral-800 |

Note the shadcn/ui name collision: shadcn's `accent` slot means "muted hover surface", while this playbook's "accent" means the one saturated brand colour. The mapping above keeps shadcn's `accent` on the brand ramp's light step, and the saturated brand colour lives in `primary`. Pick one meaning per project and write it down.

---

## Part 4 — Typography

### 4.1 Choose three roles, never more

| Role | Purpose | Selection rule |
|---|---|---|
| Display | Headlines, hero, editorial | Serif with contrast, or a tight grotesque. Distinctive shapes. |
| Body | Paragraphs, UI labels, everything else | Neutral, high x-height, excellent at 16 px |
| Mono | Prices, SKUs, IDs, code, specs | Tabular figures, legible at 12–13 px |

Pairings by archetype:

| Archetype | Display | Body | Mono |
|---|---|---|---|
| Luxury / editorial | High-contrast serif (Didone or old-style) | Neutral grotesque | Mono for prices/SKUs |
| Artisan | Warm serif or humanist | Humanist sans | Rarely used |
| Mass-market | Tight geometric sans | Same family, 2 weights | Only for prices |
| Clinical / tech | Tight grotesque | Same family | Mandatory for values and IDs |
| Playful | Rounded geometric sans | Same family | No |
| Finance | Grotesque with tabular numerals | Same family | Mandatory |
| Hospitality | Serif | Neutral sans | No |

Use `next/font/google` with `display: "swap"` and a `variable` option; if the build machine has no network access to the font host, use `next/font/local` with self-hosted files instead. Never render a font with `display: "block"` — it hides text for up to 3 s on slow connections.

### 4.2 Fluid type scale with `clamp()`

Derive every fluid step with the same formula, from a 360 px floor to a 1920 px ceiling:

```
slope     = (max_px - min_px) / (1920 - 360)          → in vw
intercept = min_px - slope * 360                     → in px, convert to rem
size      = clamp(min_rem, intercept_rem + slope_vw, max_rem)
```

Worked (fluid steps only; small text is fixed):

| Token | Min | Max | Formula | 360 px | 768 px | 1440 px | 1920 px |
|---|---|---|---|---|---|---|---|
| `display` | 40 px | 88 px | `clamp(2.5rem, 1.807rem + 3.077vw, 5.5rem)` | 40 | 52.6 | 84.2 | 88 |
| `h1` | 32 px | 52 px | `clamp(2rem, 1.712rem + 1.282vw, 3.25rem)` | 32 | 40 | 49.5 | 52 |
| `h2` | 26 px | 40 px | `clamp(1.625rem, 1.423rem + 0.897vw, 2.5rem)` | 26 | 32.9 | 38.9 | 40 |
| `h3` | 22 px | 28 px | `clamp(1.375rem, 1.289rem + 0.385vw, 1.75rem)` | 22 | 25 | 27.5 | 28 |
| `h4` | 18 px | 22 px | `clamp(1.125rem, 1.067rem + 0.256vw, 1.375rem)` | 18 | 20 | 21.7 | 22 |
| `body-lg` | 18 px | 20 px | `clamp(1.125rem, 1.096rem + 0.128vw, 1.25rem)` | 18 | 19 | 19.8 | 20 |
| `body` | 16 px | 16 px | `1rem` | 16 | 16 | 16 | 16 |
| `body-sm` | 14 px | 14 px | `0.875rem` | 14 | 14 | 14 | 14 |
| `caption` | 12 px | 12 px | `0.75rem` | 12 | 12 | 12 | 12 |

Never fluid-scale below 16 px: browsers zoom text, and a `vw` size fights the user's font-size preference.

### 4.3 Weight, tracking, leading rules

| Token | Weight | Tracking | Leading |
|---|---|---|---|
| display | 400–500 (serif) or 600–700 (sans) | `-0.02em` (sans) / `0` (serif) | 1.0–1.1 |
| h1–h2 | 600 | `-0.015em` | 1.15 |
| h3–h4 | 600 | `-0.01em` | 1.25 |
| body-lg / body | 400 | `0` | 1.5 |
| body-sm | 400–500 | `0` | 1.5 |
| caption / label | 500 | `0.02em` (uppercase) | 1.4 |
| mono | 400–500 | `0` | 1.5 |

Hard rules:

- **Body copy never drops below 16 px with a 1.5 line-height.** Long-form reading passages use 18–20 px with 1.6.
- **Uppercase only for short labels** (≤ 3 words) and only at `body-sm` or `caption` size, always with positive tracking.
- **Tracking goes negative as size grows.** Large sans headlines at `0` tracking look loose; small uppercase at `0` tracking looks cramped.
- **Limit weights to three per family** (regular, medium/semibold, bold). More than three and the page reads as unedited.
- **Tabular numerals** (`font-variant-numeric: tabular-nums`) on every price, statistic and table column so digits do not jitter during animation.

---

## Part 5 — Scale: spacing, radii, elevation, grid

### 5.1 Spacing — base 4 px

Tailwind v4's default unit is already 0.25 rem (4 px). Keep it and add semantic gaps:

| Token | Value | Use |
|---|---|---|
| `space-1` … `space-16` | 0.25 rem … 4 rem (4 px steps) | Everything else |
| `space-18` / `space-22` | 4.5 rem / 5.5 rem | Section padding (fluid) |
| `gutter` | 1.5 rem mobile → 3 rem desktop | Page horizontal padding |
| `section-y` | 4rem mobile → 7rem desktop | Space between page sections |
| `stack-sm/md/lg` | 0.5 / 1 / 1.5 rem | Vertical rhythm inside a component |

**Rules**: every vertical gap is a multiple of 4 px; section padding scales with viewport; the gap between a heading and its content is half the gap between sections; do not use margins for layout — use `gap` and `space-y` so removal is symmetric.

### 5.2 Radii

| Token | Value | Apply to |
|---|---|---|
| `radius-none` | 0 | Full-bleed media, editorial rules |
| `radius-xs` | 2 px | Tags, chips, swatches |
| `radius-sm` | 4 px | Inputs, small buttons, table cells |
| `radius-md` | 8 px | Buttons, cards, popovers |
| `radius-lg` | 12 px | Feature cards, panels |
| `radius-xl` | 16 px | Media, large modals |
| `radius-2xl` | 24 px | Rare — hero media, marketing shapes |
| `radius-full` | 9999 px | Avatars, dots, pills (only when the brand is pill-shaped) |

**Rules**: pick **one** radius for interactive surfaces and one for media, and do not vary them per component. Cards in a grid share a radius. Buttons are never more rounded than their cards. A page of uniformly rounded cards is the generic-AI look — vary the composition (rules, edge-to-edge media, asymmetric grid) instead of inventing a new radius per card.

### 5.3 Elevation — layered, never a blob

Each level is a stack of 2–4 shadows with distinct blur and spread, decreasing opacity, all tinted with the ink hue (never pure black):

| Token | Layers | Use |
|---|---|---|
| `shadow-elev-1` | 2 | Resting card, sticky header |
| `shadow-elev-2` | 3 | Card hover, dropdown, sticky footer |
| `shadow-elev-3` | 4 | Modal, drawer, popover |
| `shadow-focus` | 2 rings | Focus indicator only |

A correct `shadow-elev-2`:

```css
--shadow-elev-2:
  0 1px 2px -1px rgb(33 30 26 / 0.10),
  0 4px 8px -2px rgb(33 30 26 / 0.08),
  0 12px 24px -8px rgb(33 30 26 / 0.06);
```

**Rules**: a shadow always includes a tight contact shadow (the darkest, smallest layer) — that is what makes the surface sit on the page. Never one large blurred shadow. Do not animate shadows; animate `transform` instead (see `references/motion-animation-engineering.md`). Borders and shadows are alternatives, never both on the same surface at full strength.

### 5.4 Grid, containers, breakpoints

| Token | Value | Use |
|---|---|---|
| `container-content` | 75rem (1200 px) | Default page container |
| `container-wide` | 90rem (1440 px) | Full-bleed-ish layouts, editorial |
| `container-reading` | 42rem (672 px) | Long-form article measure (≈ 70 characters) |
| `container-narrow` | 48rem (768 px) | Auth pages, checkout, forms |

| Breakpoint | Value | Layout change |
|---|---|---|
| base | 0–639 px | 4-column grid, single column of content |
| `sm` | 40rem (640 px) | 8-column grid |
| `md` | 48rem (768 px) | 8-column grid, two-column forms |
| `lg` | 64rem (1024 px) | 12-column grid, desktop nav appears |
| `xl` | 80rem (1280 px) | Wider gutters, larger media |
| `2xl` | 96rem (1536 px) | Maximum container width reached |

Grid: 12 columns at `lg` and above, 8 at `md`–`lg`, 4 below `md`. Gutter 1.5 rem → 2 rem → 3 rem. Use `grid-cols-12` with `col-span-*`; never absolute positioning for layout.

---

## Part 6 — Iconography and motion tokens

**Icons** (`lucide-react`):

- One icon set per project, one stroke weight (default 2; use 1.5 for large decorative marks). Never mix weights.
- Sizes: 16 px inline with text, 20 px in buttons and nav, 24 px in cards, 32 px+ as a display mark. Always `size` + `strokeWidth` set explicitly; never scale an icon with CSS transform (it blurs strokes).
- Decorative icons get `aria-hidden="true"`. Meaningful icons get an `aria-label` on the control, not on the SVG.
- Never wrap an icon in a coloured circle unless the circle carries meaning (a status, a count, a category marker). This is the single most common tell of a generated site.
- Icons never convey meaning alone — pair with a label or an accessible name.

**Motion tokens** (durations, easings, reveal rules) are defined once in `references/motion-animation-engineering.md`. Do not invent durations in components. The summary: `150 ms` micro, `250 ms` standard, `400 ms` emphasis; never exceed `600 ms`; every animation must be removable under `prefers-reduced-motion`.

---

## Part 7 — Token architecture (Tailwind v4)

### 7.1 One file, one source of truth

Put every token in `app/globals.css`. Tailwind v4 needs no `tailwind.config.js`; a config file in a v4 project is a smell unless it exists for a documented reason.

Two mechanisms:

- `@theme` — static tokens (ramps, fonts, spacing, radii, shadows, easings). Generates utilities: `--color-brand-600` → `bg-brand-600`.
- `@theme inline` — semantic tokens whose value is a `var()` that changes between light and dark. Generates utilities: `--color-primary` → `bg-primary`.

### 7.2 Complete `app/globals.css`

```css
/* app/globals.css — single source of truth for the design system.
   Tailwind CSS v4 CSS-first configuration. There is no tailwind.config.js. */

@import "tailwindcss";

/* Class-based dark mode. Without this line v4 follows prefers-color-scheme. */
@custom-variant dark (&:is(.dark *));

/* ---------------------------------------------------------------------------
   Semantic tokens. Light values live in :root, dark values in .dark.
   Components only ever reference these, never a raw ramp step.
   --------------------------------------------------------------------------- */
@layer base {
  :root {
    --background: #faf8f4;          /* neutral-50 */
    --foreground: #211e1a;          /* neutral-950 */
    --card: #ffffff;
    --card-foreground: #211e1a;
    --popover: #ffffff;
    --popover-foreground: #211e1a;
    --primary: #a65226;             /* brand-600 — 5.45:1 with #ffffff */
    --primary-foreground: #ffffff;
    --secondary: #f4f0e8;           /* neutral-100 */
    --secondary-foreground: #3e372f; /* neutral-900 */
    --muted: #f4f0e8;
    --muted-foreground: #635647;    /* neutral-700 — 6.71:1 on background */
    --accent: #f8e9db;              /* brand-100 */
    --accent-foreground: #5b2c1c;   /* brand-900 */
    --destructive: #8c2f1f;
    --destructive-foreground: #ffffff;
    --success: #2f6b45;
    --success-foreground: #ffffff;
    --warning: #966c17;
    --warning-foreground: #ffffff;
    --border: #e8e0d2;              /* neutral-200 */
    --input: #e8e0d2;
    --ring: #a65226;                /* brand-600 — focus ring */
  }

  .dark {
    --background: #211e1a;
    --foreground: #faf8f4;
    --card: #3e372f;
    --card-foreground: #faf8f4;
    --popover: #3e372f;
    --popover-foreground: #faf8f4;
    --primary: #c06a33;             /* brand-500 lifted for dark surfaces */
    --primary-foreground: #211e1a;
    --secondary: #4e443a;
    --secondary-foreground: #f4f0e8;
    --muted: #4e443a;
    --muted-foreground: #d8ccb8;    /* neutral-300 */
    --accent: #5b2c1c;
    --accent-foreground: #f8e9db;
    --destructive: #d76a55;
    --destructive-foreground: #211e1a;
    --success: #6fbf8e;
    --success-foreground: #211e1a;
    --warning: #ddbe64;
    --warning-foreground: #211e1a;
    --border: #4e443a;
    --input: #635647;
    --ring: #cfa63c;                /* accent-400 — 7.25:1 on background */
  }

  * {
    border-color: var(--border);
  }

  html {
    scroll-behavior: smooth;
    -webkit-text-size-adjust: 100%;
  }

  body {
    background-color: var(--background);
    color: var(--foreground);
    font-family: var(--font-sans);
    text-rendering: optimizeLegibility;
  }

  /* One focus treatment for the whole product. */
  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
    border-radius: var(--radius-xs);
  }

  ::selection {
    background-color: var(--primary);
    color: var(--primary-foreground);
  }
}

/* ---------------------------------------------------------------------------
   Static tokens. These generate the utilities used across the codebase.
   --------------------------------------------------------------------------- */
@theme {
  /* Brand ramp — cognac, hue anchor H 50 */
  --color-brand-50: #fdf6f0;
  --color-brand-100: #f8e9db;
  --color-brand-200: #f0d0b4;
  --color-brand-300: #e4b189;
  --color-brand-400: #d58b58;
  --color-brand-500: #c06a33;
  --color-brand-600: #a65226;
  --color-brand-700: #883f20;
  --color-brand-800: #6e3420;
  --color-brand-900: #5b2c1c;
  --color-brand-950: #32160e;

  /* Accent ramp — brass, hue anchor H 82 */
  --color-accent-50: #fcf8ec;
  --color-accent-100: #f6ebcb;
  --color-accent-200: #ebd699;
  --color-accent-300: #ddbe64;
  --color-accent-400: #cfa63c;
  --color-accent-500: #b98a22;
  --color-accent-600: #966c17;
  --color-accent-700: #755213;
  --color-accent-800: #5c4214;
  --color-accent-900: #4a3612;
  --color-accent-950: #2c1f08;

  /* Neutral ramp — warm sand */
  --color-neutral-50: #faf8f4;
  --color-neutral-100: #f4f0e8;
  --color-neutral-200: #e8e0d2;
  --color-neutral-300: #d8ccb8;
  --color-neutral-400: #b9a992;
  --color-neutral-500: #9a8a73;
  --color-neutral-600: #7c6d59;
  --color-neutral-700: #635647;
  --color-neutral-800: #4e443a;
  --color-neutral-900: #3e372f;
  --color-neutral-950: #211e1a;

  /* Typography */
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;
  --font-display: var(--font-cormorant), ui-serif, Georgia, serif;
  --font-mono: var(--font-jetbrains), ui-monospace, monospace;

  --text-display: clamp(2.5rem, 1.807rem + 3.077vw, 5.5rem);
  --text-display--line-height: 1.05;
  --text-display--letter-spacing: -0.02em;
  --text-h1: clamp(2rem, 1.712rem + 1.282vw, 3.25rem);
  --text-h1--line-height: 1.15;
  --text-h1--letter-spacing: -0.015em;
  --text-h2: clamp(1.625rem, 1.423rem + 0.897vw, 2.5rem);
  --text-h2--line-height: 1.15;
  --text-h2--letter-spacing: -0.015em;
  --text-h3: clamp(1.375rem, 1.289rem + 0.385vw, 1.75rem);
  --text-h3--line-height: 1.25;
  --text-h4: clamp(1.125rem, 1.067rem + 0.256vw, 1.375rem);
  --text-h4--line-height: 1.3;
  --text-body-lg: clamp(1.125rem, 1.096rem + 0.128vw, 1.25rem);
  --text-body-lg--line-height: 1.6;
  --text-body: 1rem;
  --text-body--line-height: 1.5;
  --text-body-sm: 0.875rem;
  --text-body-sm--line-height: 1.5;
  --text-caption: 0.75rem;
  --text-caption--line-height: 1.4;

  /* Spacing — base 4px */
  --spacing: 0.25rem;
  --spacing-gutter: clamp(1.5rem, 1rem + 2vw, 3rem);
  --spacing-section: clamp(4rem, 3rem + 4vw, 7rem);

  /* Radii */
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
  --radius-2xl: 24px;
  --radius-full: 9999px;

  /* Layered elevation */
  --shadow-elev-1:
    0 1px 2px -1px rgb(33 30 26 / 0.10),
    0 1px 3px 0 rgb(33 30 26 / 0.06);
  --shadow-elev-2:
    0 1px 2px -1px rgb(33 30 26 / 0.10),
    0 4px 8px -2px rgb(33 30 26 / 0.08),
    0 12px 24px -8px rgb(33 30 26 / 0.06);
  --shadow-elev-3:
    0 1px 2px -1px rgb(33 30 26 / 0.12),
    0 6px 12px -3px rgb(33 30 26 / 0.10),
    0 16px 32px -10px rgb(33 30 26 / 0.08),
    0 32px 64px -24px rgb(33 30 26 / 0.06);
  --shadow-focus:
    0 0 0 2px var(--background),
    0 0 0 4px var(--ring);

  /* Easings */
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-entrance: cubic-bezier(0, 0, 0.2, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --ease-emphasized: cubic-bezier(0.2, 0, 0, 1);

  /* Breakpoints */
  --breakpoint-sm: 40rem;
  --breakpoint-md: 48rem;
  --breakpoint-lg: 64rem;
  --breakpoint-xl: 80rem;
  --breakpoint-2xl: 96rem;

  /* Containers */
  --container-narrow: 48rem;
  --container-reading: 42rem;
  --container-content: 75rem;
  --container-wide: 90rem;
}

/* ---------------------------------------------------------------------------
   Semantic utilities. `inline` keeps the var() reference live, so the
   light/dark swap happens without regenerating utilities.
   --------------------------------------------------------------------------- */
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
}

/* ---------------------------------------------------------------------------
   Motion opt-out. Every animation in the product must be removable.
   --------------------------------------------------------------------------- */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### 7.3 Font wiring in `app/layout.tsx`

```tsx
import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-cormorant",
  display: "swap",
  weight: ["400", "500", "600"],
});
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: { default: "Atelier Nord", template: "%s — Atelier Nord" },
  description: "Hand-finished footwear, made in Portugal.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${display.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-background text-body text-foreground antialiased">{children}</body>
    </html>
  );
}
```

### 7.4 Wire shadcn/ui to the tokens

Run the official init once, then edit `components.json` so shadcn writes into your token system rather than its defaults:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": true,
  "tsx": true,
  "tailwind": {
    "config": "",
    "css": "app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  },
  "iconLibrary": "lucide",
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  }
}
```

`"config": ""` is the important line: in a v4 project there is no config file to point at. `"cssVariables": true` makes shadcn components emit `bg-primary`, `text-muted-foreground`, `border-border` — which your `@theme inline` block already resolves.

Then create the merge helper shadcn expects:

```ts
// lib/utils.ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
```

Add the shadcn primitive, then override its palette classnames to your tokens. A shadcn button after tokenisation:

```tsx
// components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-body-sm font-medium transition-colors duration-150 ease-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-brand-700",
        secondary: "bg-secondary text-secondary-foreground hover:bg-neutral-200",
        outline: "border border-border bg-transparent text-foreground hover:bg-secondary",
        ghost: "bg-transparent text-foreground hover:bg-secondary",
        accent: "bg-accent-400 text-neutral-950 hover:bg-accent-500",
        destructive: "bg-destructive text-destructive-foreground hover:opacity-90",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3",
        md: "h-11 px-5",
        lg: "h-13 px-7 text-body",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
```

Note `h-13` in the `lg` size: `13` is a valid Tailwind v4 spacing step (`3.25rem`) because v4 computes spacing dynamically from the base unit.

### 7.5 Dark mode

Dark mode is a **token swap**, not a second stylesheet:

1. `:root` holds light values, `.dark` holds dark values, both defined in `@layer base`.
2. `@theme inline` maps semantic names to those variables, so `bg-background` resolves to `var(--background)` at paint time.
3. Toggle the `dark` class on `<html>`; persist the choice, but always respect the OS setting until the user explicitly chooses. Implement the toggle server-side-safe (a small inline script in `<head>` that sets the class before first paint to avoid a flash) — never gate the initial theme on React hydration.
4. Re-derive the ramps for dark rather than mirroring them: raise L of the primary by roughly 0.08 and drop C by roughly 40%, so cognac reads as cognac on dark rather than as orange-brown.
5. Test both themes: `--shadow-elev-*` use `rgb(33 30 26 / …)` and will disappear on a dark background — in dark mode, express elevation with a lighter border instead of a shadow.

---

## Part 8 — Brand distinctiveness checklist

Run this against the built page. Each ban has a replacement. A site that trips three or more of these reads as generated.

| # | Ban | Why it kills the brand | Do this instead |
|---|---|---|---|
| 1 | Purple-to-blue gradient background or hero | The default of every generated landing page; no brand meaning | One flat surface plus one accent; if a gradient is required, use a single-hue ramp from the neutral or brand ramp at ≤ 8% chroma difference |
| 2 | Every card has the same radius, padding and shadow | Uniformity reads as a template | Vary the composition: full-bleed media cards, rule-separated lists, asymmetric spans, one signature device repeated |
| 3 | Glassmorphism (blur + transparency) by default | Blur is expensive, breaks contrast, and is a 2020 SaaS cliché | Solid surfaces with 1 px borders and layered shadows; use translucency only on a sticky header over known content, with a fallback solid colour |
| 4 | Icons inside random coloured circles | Pure decoration; no meaning per circle | Use the icon alone, aligned to a text baseline; use a circle only for status, count or category |
| 5 | Oversized empty hero (headline floating in whitespace with a stock photo) | Wastes the fold; no product, no action | Put the product, the price, the proof or the CTA above the fold; cap hero height at 80 dvh |
| 6 | Three identical feature cards with icon + title + paragraph | Generic; interchangeable with any other site | Write the feature as a demonstration (a number, a comparison, a screenshot), or replace the row with a single strong statement plus a detail block |
| 7 | Fake social proof (fabricated testimonials, star ratings, customer counts) | Unethical and detectable | Use real, attributed content; if unavailable, omit the section entirely rather than inventing it |
| 8 | Gradient text on headings | Legibility risk; reads as a template | Solid ink; reserve the accent for one word or one rule |
| 9 | `Lorem ipsum`-shaped filler copy | Signals an unfinished build | Write real sentences about the actual product; the brief, not the design, carries the content | <!-- skill-allow-placeholder -->
| 10 | Dark-mode mode that only inverts the greys | Inverse is not a theme | Re-derive each ramp for dark (Part 7.5) and switch elevation to borders |
| 11 | Multiple font families beyond display + body + mono | Visual noise | Three roles maximum |
| 12 | Rounded pill buttons on a brand that is not pill-shaped | Inconsistent with the register | One button radius project-wide, chosen by the archetype |
| 13 | Layout shift on load (fonts and images arriving late) | Feels broken; hurts LCP | Reserve space with `aspect-ratio`, preload the display font, size every image |
| 14 | Emoji used as iconography | Inconsistent across platforms | `lucide-react` icons, one set, one weight |

**Distinctiveness score** — award one point per row and aim for ≥ 8:

- [ ] The palette contains a hue no competitor in the category is using.
- [ ] One signature device repeats on at least three pages.
- [ ] The display typeface is a deliberate choice that a default template would not make.
- [ ] The hero shows the real product or the real proposition, not stock imagery.
- [ ] The page has a deliberate asymmetric composition somewhere.
- [ ] Motion has a personality that matches the archetype (see `references/industry-archetypes.md`).
- [ ] Copy is specific: numbers, materials, guarantees, names.
- [ ] At least one section uses rule-separated lists instead of cards.
- [ ] Empty, loading and error states are designed, not generic.

---

## Part 9 — Procedure: from one sentence to a direction

Run these nine steps in order. Total budget: 20 minutes of work, 1 file of output.

1. **Classify.** Fill Part 1's five inputs. Cross-check against `references/industry-archetypes.md` and pick the archetype number.
2. **Lock the register.** From the price tier row in Part 1, write one sentence: *"This brand should feel like ___ and never like ___."* The second half is the more useful half.
3. **Choose the archetype traits.** Take the surface, colour strategy, type voice, shape and signature device from Part 2. Write the signature device down — you will repeat it.
4. **Pick hue anchors.** Choose the brand hue and the accent hue from Part 3.2, with ≥ 60° between them.
5. **Generate the ramps.** Apply Part 3.3 to produce three 11-step ramps. Check each against the chroma ceilings.
6. **Verify contrast.** Compute the Part 3.6 matrix for your ramps: body text on background, muted text on background, label on primary fill, accent on background, and border-on-surface. Fix every failure before writing components.
7. **Choose type.** Pick display + body + mono from Part 4.1. Compute the fluid steps from Part 4.2 — do not eyeball them.
8. **Set scale.** Spacing, radii, elevation, containers, breakpoints from Part 5.
9. **Emit tokens.** Write `app/globals.css` from Part 7.2, replacing the example values with yours. Then run the checklist in Part 8 against the rendered page.

**Stop conditions** — do not proceed to components if any of these is true:

- The primary button label fails 4.5:1 on its own fill.
- Muted body text fails 4.5:1 on the page background.
- The accent appears on more than one element per screen, or it appears as small text on a light surface.
- Two typefaces beyond the three roles are in use.
- Any radius, shadow or colour in a component is a raw value instead of a token.

---

## Part 10 — Deliverable

Produce `docs/design-system.md` from `templates/design-system-template.md`. It must contain: the classification inputs, the brand sentence, the archetype, the full palette with measured contrast ratios, the type scale with the computed `clamp()` formulas, the spacing/radii/elevation/grid tables, the motion tokens, the distinctiveness checklist result, and the three open assumptions you made.

Cross-reference these while writing:

- `references/industry-archetypes.md` — classification, archetype routing, motion personality per archetype
- `references/premium-ui-components.md` — how the tokens are consumed by real components
- `references/motion-animation-engineering.md` — duration and easing tokens used by the `ease-*` utilities
- `references/accessibility-and-performance.md` — contrast and typography thresholds, font loading
- `references/seo-and-content.md` — heading hierarchy and metadata that depend on the type scale
- `templates/design-system-template.md` — the deliverable artifact you must fill in
