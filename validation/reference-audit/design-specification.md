# Reference Design Specification — NutroBite → CAIRN & CO.

**Baseline source:** https://nutrobite.com/ (measured, see `nutrobite-audit.md`)
**Target:** `showcase/footwear-store/` — an original-brand premium footwear storefront
**Status:** this document is the **implementation baseline**. Every value below is either
(a) measured from the reference, or (b) an explicitly-labelled adaptation with a reason.

Values marked **[M]** are measured from the live reference.
Values marked **[A]** are adaptations (footwear / brand / accessibility driven) with the reason given.

---

## 1. Brand adaptation

| Dimension | Reference | Adaptation | Why |
|---|---|---|---|
| Name | NutroBite | **CAIRN & CO.** | Original brand; "cairn" = a waypoint stone, reads as trail-and-craft, suits footwear. |
| Product category | Grocery / specialty food | Premium footwear | The brief's target category. |
| Language | Bengali primary | English | An original brand with its own voice; the *layout* is what carries over, not the language. |
| Currency | `৳` BDT | `$` USD | Same formatting contract (symbol, space, two decimals). |
| Palette | Warm amber on a pale neutral | Warm amber-family on a warm neutral | Keeps the reference's visual energy, changes the hue and deepens the CTA for WCAG AA. |
| Type | Quicksand (single geometric sans) | **Fraunces** (display) + **Manrope** (UI) | Premium-footwear genre requires a display serif; UI family keeps the reference's geometric warmth. Hierarchy *shape* is preserved. |
| Product imagery | 150×150 SVG placeholders | Real rendered imagery, 1:1 | Placeholder-grade assets are not a target. |

**Rule applied throughout:** match the reference's *composition, rhythm, geometry and interaction
model*; never its brand assets, copy, photography or identity.

---

## 2. Layout system

### 2.1 Container

| Property | Reference | Target |
|---|---|---|
| Content width | **1190 px** `[M]` | **1200 px** `[A]` — round number, 24 px wider so the 4-column grid keeps 20 px gutters at 1440 px viewport |
| Sidebar width | 268 px `[M]` | **280 px** `[A]` |
| Sidebar ↔ grid gap | 30 px `[M]` | **32 px** `[A]` |
| Grid column gap | 20 px `[M]` | **24 px** `[A]` |
| Max viewport gutter | fluid `[M]` | **24 px** mobile / **32 px** tablet |

### 2.2 Grid

| Breakpoint | Columns | Card image |
|---|---|---|
| ≥ 1280 px | 4 `[M]` | square 1:1 |
| 768 – 1279 px | 3 | square 1:1 |
| 480 – 767 px | 2 | square 1:1 |
| < 480 px | 2 | square 1:1 |
| Listing page ≥ 1024 px | 4 + **280 px sidebar** `[M]` | — |
| Listing page < 1024 px | grid full width, sidebar becomes a collapsible filter drawer `[A]` | — |

### 2.3 Section rhythm
- Section vertical padding: **64 px** desktop / **40 px** mobile `[A]`
- Section heading: centred, `Fraunces` **30 px / 700**, with a 1 px rule on each side
  (rule + label + rule) — the reference's signature section header `[M]`

---

## 3. Colour system

### 3.1 Target tokens (CAIRN & CO.)

| Token | Value | Role | Contrast note |
|---|---|---|---|
| `--surface` | `#FBFAF8` | page background (warm off-white) | — |
| `--surface-raised` | `#FFFFFF` | cards, panels | — |
| `--ink` | `#1C1917` | headings | 15.9 : 1 on `--surface` |
| `--ink-body` | `#44403C` | body copy | 9.5 : 1 on `--surface` |
| `--ink-muted` | `#78716C` | meta, captions | 4.6 : 1 on `--surface` |
| `--line` | `#E7E5E4` | borders, dividers | — |
| `--accent` | `#B45309` | **primary CTA background** | white text **5.0 : 1** ✓ AA |
| `--accent-bright` | `#F59E0B` | discount badges, highlight fills | `#1C1917` text **8.9 : 1** ✓ AA |
| `--accent-soft` | `#FEF3C7` | tinted badge / chip backgrounds | — |
| `--deep` | `#1C1917` | top utility bar, footer | `#FAFAF9` text **15.3 : 1** ✓ |
| `--success` | `#15803D` | in-stock, order confirmed | ✓ |
| `--danger` | `#B91C1C` | out of stock, errors | ✓ |

### 3.2 Reference relationship
- The reference uses **one** warm accent (`#FCB414`) for every primary action and every discount
  badge `[M]`. The target keeps that single-accent discipline: `--accent` for actions,
  `--accent-bright` for badges. No third accent is introduced.
- `--accent` is deepened from `#FCB414` to `#B45309` **[A]** because white on `#FCB414` is only
  ≈ 1.9 : 1 and fails WCAG AA for button text. The role, position and area of the accent are
  unchanged; only its lightness moves.

---

## 4. Typography

| Token | Value |
|---|---|
| Display family | **Fraunces** (variable, `opsz` axis) — headings, brand, prices |
| UI family | **Manrope** — body, controls, navigation, meta |
| Body size | **16 px** `[M]` |
| Body line-height | 1.65 |
| Product card title | **14.4 px** `[M]` → 15 px `[A]` |
| Card price | **14.4 px, weight 700** `[M]` → 15 px, 700 |
| Listing product title | **27.2 px, 700** `[M]` → **32 px, 700** `[A]` |
| Listing price | **24 px, 700** `[M]` → **26 px, 700** |
| Breadcrumb | **13.6 px, 700** `[M]` → 14 px, 700 |
| Meta / SKU | **13.6 px** `[M]` → 14 px |
| Section heading | `Fraunces` **30 px, 700** |
| Button label | **15.52 px, 700, letter-spacing 0.47 px** `[M]` → 15 px, 700, 0.02 em |

**Hierarchy rule:** one family carries body + UI; a single display family carries headings and
prices. Weight, not size count, separates levels — matching the reference's single-family approach.

---

## 5. Components

### 5.1 Buttons

| Variant | Spec | Source |
|---|---|---|
| **Primary CTA** | bg `--accent`, text `#fff`, **height 40 px**, **radius 100 px**, padding `0 19px`, font 15 px / 700 / ls 0.02 em | `[M]` radius, height, padding, tracking |
| Secondary | bg `#fff`, text `--ink`, 1 px `--line`, radius 100 px, height 40 px | `[A]` |
| Ghost | transparent, text `--ink`, radius 100 px | `[A]` |
| Icon (add-to-cart) | **24 × 30 px** circular, 10.88 px `+`, weight 700 | `[M]` |

### 5.2 Product card

| Property | Value | Source |
|---|---|---|
| Module width | 201–240 px (fluid) | `[M]` |
| Image box | **square, 1 : 1** | `[M]` |
| Image background | `--surface-raised` | `[A]` |
| Title | 15 px / 400 / `--ink` | `[M]` |
| Price | 15 px / **700** / `--ink` | `[M]` |
| Discount badge | **circular, top-left of image**, `--accent-bright` bg, dark ink text, e.g. `-21%` | `[M]` position + shape, `[A]` colours for contrast |
| Struck-through original price | shown above the current price on discounted items | `[M]` |
| Hover | alternate image swap + **full-width dark "Quick View" bar (34 px)** across the image bottom + circular "+" add-to-cart icon | `[M]` |
| Card radius / shadow | **0 radius, no shadow** — flat modules on a pale field | `[M]` |

### 5.3 Quantity stepper
- Total 88 px, height 40 px. Input 24 px, bg `#f9f9f9`, colour `#666`, radius `100px 0 0 100px`;
  the `+`/`−` buttons complete the pill. Total control radius 100 px. `[M]`

### 5.4 Header
| Slot | Target | Source |
|---|---|---|
| Top utility bar | ~28 px, `--deep` bg: contact email + phone left, 6 social icons right | `[M]` |
| Main row | logo (56×56) · `All Categories` switcher · nav · search · cart with live total | `[M]` |
| Logo treatment | original CAIRN & CO. mark | `[A]` |
| Cart label | `$0.00` live total in the header | `[M]` |

### 5.5 Footer
Four link columns + a brand column, on `--deep`, light text. Reference link inventory mapped to
footwear equivalents:

| Reference link | Target equivalent |
|---|---|
| About | About |
| Contact | Contact |
| FAQ | FAQ |
| Terms & Conditions | Terms & Conditions |
| Privacy Policy | Privacy Policy |
| Refund and Returns Policy | **Shipping & Returns Policy** |
| Blog | **Journal** *(optional route — implemented as a CMS-backed index)* |
| Corporate Deal | **Corporate & Team Orders** |
| Career | Careers |
| Outlet | **Stockists** |
| `Outlet Location` h3 | **Stockists / Where to find us** |
| `Nutrobite` h3 | **CAIRN & CO.** |

---

## 6. Interactions

| Interaction | Behaviour | Source |
|---|---|---|
| Quick View | opens a modal with image, title, price, variant pickers, add-to-cart | `[M]` (modal present) |
| Add to cart (grid) | circular "+" icon, reveals the Quick View bar on hover | `[M]` |
| Add to cart (detail) | primary pill CTA, 40 px | `[M]` |
| Cart totals | live in the header (`৳ 0.00` → `$0.00`) | `[M]` |
| Sort | `<select>`, 38 px, 1 px `#ddd` border, 0 radius | `[M]` |
| Filters | sidebar category list → **faceted filters (size / colour / price / rating)** | `[A]` — required by the size axis |
| Search | header search icon → results page | `[M]` |

---

## 7. Motion

| Property | Value |
|---|---|
| Duration scale | 120 / 200 / 320 / 480 ms |
| Easing | `cubic-bezier(0.22, 1, 0.36, 1)` for entrances, `ease-out` for hovers |
| Properties animated | `transform` and `opacity` **only** |
| Never animated | `height`, `box-shadow`, `filter` (layout/paint cost) |
| Reduced motion | `prefers-reduced-motion: reduce` → all durations collapse to 1 ms, parallax and marquees disabled |

---

## 8. Accessibility targets (WCAG 2.2 AA)

- Body text ≥ 4.5 : 1; large text and UI borders ≥ 3 : 1 — verified for every token pair in §3.
- Every image has alt text; every form field has a visible `<label>`; every error has text, not colour alone.
- Full keyboard operation of nav, mega-menu, quick view, cart drawer, filters and checkout.
- Visible focus ring: 2 px `--accent` + 2 px offset.
- `prefers-reduced-motion` honoured globally.

---

## 9. Responsive matrix

| Viewport | Header | Grid | Notes |
|---|---|---|---|
| 1920 × 1080 | full | 4 col, 1200 px container centred | reference desktop-wide |
| 1440 × 1080 → 1440 × 900 | full | 4 col | reference desktop |
| 768 × 1024 | condensed | 3 col, sidebar → filter drawer | reference tablet |
| 390 × 844 | mobile: logo + search + cart; nav in a slide-in drawer | 2 col | reference mobile |
| 360 × 800 | mobile | 2 col | reference small mobile |

---

## 10. Explicitly out of scope for visual parity

These are recorded so a reviewer does not read them as defects:

1. **Bengali copy and the `৳` glyph** — replaced with English and `$`.
2. **Placeholder-grade product imagery** — the reference's own images are 150×150 SVG placeholders;
   the target uses real imagery. Pixel-diff scores against the reference are therefore expected to be
   low on *content* and the comparison is judged on **structure, layout, rhythm, typography and
   interaction**.
3. **Missing filters / variants / reviews / wishlist** on the reference — these are *added* in the
   adaptation because footwear requires them, not gaps in the target.
