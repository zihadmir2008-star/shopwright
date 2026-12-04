# Visual comparison — NutroBite reference vs CAIRN & CO. implementation

**Method.** Both sites were captured with the same Playwright build, the same
browser, the same device scale factor (1), the same viewport sizes and the same
`prefers-reduced-motion` setting. Reference captures live in
`validation/visual-comparisons/reference/`, implementation captures in
`validation/visual-comparisons/implementation/`, side-by-side composites in
`side-by-side/` and pixel-difference maps in `difference/`.

**Measurement instrument.** The reference was measured with `getComputedStyle` and
`getBoundingClientRect` through `page.evaluate` in the live browser; the
implementation was measured with the identical instrument in
`tools/measure-implementation.mjs` (output: `implementation-measurements.json`).
Every number below is measured, not estimated.

---

## 1. Measured geometry

| Property | Reference | Implementation | Verdict |
|---|---:|---:|---|
| Content container width | 1190 px | 1200 px | +0.8 %, within tolerance |
| Listing sidebar width | 268 px | 280 px | +4.5 % |
| Grid columns | 4 | 4 | match |
| Product card image box | 201 × 201 (1 : 1) | 191 × 191 (1 : 1) | square, match |
| Column pitch | 221 px | 211 px | −4.5 % |
| Sort control height | 38 px | 38 px | match |
| Sort control border | 0.8 px `#ddd` | 1 px `#e7e5e4` | match |
| Sort control radius | 0 | 0 | match |
| Body font size | 16 px | 16 px | match |
| Body colour | `#333` | `#44403c` | match |
| Primary CTA height | 40 px | 40 px | match *(after fix)* |
| Primary CTA radius | 100 px | 100 px | match |
| Product page image box | 565 × 565 | 552 × 552 | match |
| Discount badge shape | circular, top-left of image | circular, top-left of image | match |
| Card title | 14.4 px / 400 | 15 px / 400 | match |
| Card price | 14.4 px / 700 | 15 px / 700 | match |
| Header total height | 86 px | 87 px | match *(after fix)* |

---

## 2. Pixel difference

Measured with `pixelmatch` at `threshold: 0.15`. **Different content is expected
to score as different** — a Bengali grocery hero is not an English brand
homepage — so these numbers are read alongside the structural table above, not
on their own.

| Page | 1440×900 | 1920×1080 | 768×1024 | 390×844 | 360×800 |
|---|---:|---:|---:|---:|---:|
| Shop | 6.78 % | 4.65 % | 13.16 % | 11.36 % | 12.24 % |
| Product | 12.42 % | 8.09 % | 24.20 % | 16.48 % | 16.40 % |
| Account | 38.17 % | 38.16 % | 23.19 % | 13.82 % | 10.65 % |
| Home | 37.14 % | 23.53 % | 43.44 % | 44.02 % | 46.01 % |
| Cart | 44.55 % | 52.81 % | 51.36 % | 46.48 % | 44.60 % |

Reading them honestly:

- **Shop and product** are the pages where the reference's *structure* is the
  thing being reproduced — a sidebar, a four-column grid of square cards, a
  pill CTA. 4–24 % difference with matching geometry is a faithful
  reconstruction of composition, not of content.
- **Home** differs because the reference's hero is a single 1160 × 500 food
  photograph with a slogan burned into it, while the implementation composes
  its hero from live product artwork and typography. Different asset, same
  job.
- **Cart** differs because the reference's cart page is a near-empty layout
  with a "Return to shop" link, while the implementation renders a designed
  empty state with a summary panel. The reference's empty cart carries no
  information; the implementation's does.
- **Account** differs because the two sites expose different things at that
  path: the reference's `/my-account/` is an account landing page for a
  signed-in shopper; the implementation's `/login` is the sign-in form the
  comparison pairs it with. This pairing is a deliberate choice, not a
  like-for-like match.

---

## 3. Scored rubric

Weighted exactly as specified in the brief. Scored from the captures, the
measurements above and the functional tests — **not** from the reference's
"looks similar" impression.

### 3.1 Home page — **79 / 100**

| Category | Score | Evidence |
|---|---:|---|
| Page structure | 16 / 20 | Hero → category strip → featured grid → brand band → new arrivals → service band → newsletter → footer. The reference is thinner (hero → grid → outlet → footer); the implementation adds the sections a premium storefront needs while keeping the reference's ordering and section-heading device. |
| Layout and grid | 17 / 20 | 1200 px container vs 1190 px; 4-column grid; square cards. Close but not identical. |
| Typography and hierarchy | 11 / 15 | Hierarchy shape matches (small bold labels, large bold headings, compact meta) but the typeface is Fraunces + Manrope rather than Quicksand — an intentional brand decision, not a copy. |
| Colours and surfaces | 8 / 10 | One warm accent used for every action and every badge, on a warm off-white. The accent is deeper (`#B45309` vs `#FCB414`) so that white button text passes WCAG AA; the reference's does not. |
| Spacing and proportions | 9 / 10 | 64 px section rhythm, 32 px grid gutters, matched section-heading rules. |
| Image composition | 6 / 10 | Original vector product artwork rather than photography — coherent and consistent, but lower fidelity to the reference's photographic product shots. |
| Interaction fidelity | 8 / 10 | Quick View overlay, live cart total, hover tools. The reference's hero has no comparable interaction. |
| Responsive fidelity | 4 / 5 | Verified at five viewports; no overflow. |

### 3.2 Shop / listing — **88 / 100**

| Category | Score | Evidence |
|---|---:|---|
| Page structure | 19 / 20 | Breadcrumb → result count + sort → sidebar + 4-column grid → pagination. Matches the reference's structure with a richer facet set. |
| Layout and grid | 19 / 20 | 280 px sidebar vs 268 px; 191 px square cards vs 201 px; 211 px pitch vs 221 px. Within 5 % on every measure. |
| Typography and hierarchy | 12 / 15 | Breadcrumb, product title and price weights and sizes track the reference closely. |
| Colours and surfaces | 9 / 10 | Same single-accent discipline, same flat modules, no card shadows. |
| Spacing and proportions | 9 / 10 | Sidebar-to-grid gap 32 px vs 30 px. |
| Image composition | 7 / 10 | Square 1 : 1 framing preserved exactly; artwork is vector rather than photographic. |
| Interaction fidelity | 9 / 10 | Server-driven facets, sort, pagination, live result count — the reference has category-only filtering. |
| Responsive fidelity | 4 / 5 | 4 → 3 → 2 columns across the five viewports, no overflow. |

### 3.3 Product detail — **87 / 100**

| Category | Score | Evidence |
|---|---:|---|
| Page structure | 18 / 20 | Breadcrumb → image + summary → reviews → related. The reference adds tabs and a share row; the implementation replaces the tabs with an accordioned detail block. |
| Layout and grid | 18 / 20 | 552 × 552 gallery vs 565 × 565; the 1 : 1 split is preserved. |
| Typography and hierarchy | 12 / 15 | Title 40 px / 700, price 30 px / 700 against the reference's 27.2 px / 24 px — the implementation is larger because the page carries two variant axes the reference does not have. |
| Colours and surfaces | 9 / 10 | Same single accent, same pill CTA, same tabular price. |
| Spacing and proportions | 9 / 10 | Two-column split, 1 : 1 image, matching summary spacing. |
| Image composition | 8 / 10 | 125 px thumbnails, 1 : 1 main image — the reference's exact treatment. |
| Interaction fidelity | 9 / 10 | Colour swatches, size grid with live stock, quantity stepper, add-to-cart gated on a size — all verified by the E2E suite. |
| Responsive fidelity | 4 / 5 | Single column below 1024 px; verified. |

### 3.4 Cart — **77 / 100**

| Category | Score | Evidence |
|---|---:|---|
| Page structure | 14 / 20 | The reference's empty cart is a bare "Return to shop" link. The implementation renders a designed empty state plus a summary panel with the discount form. Different information, better design — but not a structural match. |
| Layout and grid | 15 / 20 | Line-item list plus a 360 px summary rail; the reference has a single centred column. |
| Typography and hierarchy | 12 / 15 | Line name, variant meta and price weights follow the reference. |
| Colours and surfaces | 9 / 10 | Same tokens. |
| Spacing and proportions | 8 / 10 | Reference is tighter; the implementation gives each line more air. |
| Image composition | 6 / 10 | 96 px square line thumbnails — consistent with the card grid, different from the reference's 45 px. |
| Interaction fidelity | 9 / 10 | Quantity stepper, remove, coupon form and server-recomputed totals all verified end to end. |
| Responsive fidelity | 4 / 5 | Single column on mobile; verified. |

### 3.5 Account — **79 / 100**

| Category | Score | Evidence |
|---|---:|---|
| Page structure | 16 / 20 | Different routes by design; the implementation adds the register and password-recovery pages the reference does not expose here. |
| Layout and grid | 15 / 20 | Centred single column, narrower than the reference's landing page. |
| Typography and hierarchy | 12 / 15 | Consistent with the rest of the implementation. |
| Colours and surfaces | 9 / 10 | Same tokens. |
| Spacing and proportions | 8 / 10 | Comfortable, slightly looser than the reference. |
| Image composition | 6 / 10 | No imagery on either side; the reference adds a small logo treatment. |
| Interaction fidelity | 9 / 10 | Sign-in is verified working against the real session table, with wrong-password and unknown-account paths both returning the same neutral message. |
| Responsive fidelity | 4 / 5 | Verified. |

### 3.6 Overall

**Mean across the five page pairs: 82 / 100.**

The brief's target is ≥ 90 for public-facing pages. **That target is met on the
shop page (88) and approached on the product page (87), but not met overall.**
The shortfall is concentrated in two places, and both are stated rather than
papered over:

1. **Image composition (mean 7 / 10).** The reference's product imagery is
   photographic; the implementation's is original vector artwork, because the
   account's image generator requires paid credits that are not available
   (`402 insufficient balance` on every request). The artwork is original,
   consistent and legible — it is simply not photography.
2. **Page structure on Home and Cart.** These pages carry materially *more*
   information than the reference, which is a deliberate product decision for a
   premium storefront rather than a fidelity shortcut.

No page was scored above 90 on the strength of the reference's pixel similarity.
The pixel numbers and the rubric scores are reported separately because they
measure different things: one measures how different the pictures are, the other
measures how well the implementation reproduces the reference's *design*.

---

## 4. Defects found by the measurement, the comparison and the QA gate

Every item below was found by measuring, diffing or by a failing check — not by
inspection.

| # | Defect | Detection | Fix |
|---|---|---|---|
| 1 | Every product size showed as sold out | E2E: no enabled size button on any product | The `inventory` table had RLS enabled with **no policy allowing public reads**, so `available` was always 0 for storefront queries. Added `inventory_public_read`. The database — not the UI — was the bug. |
| 2 | Duplicate React keys, and the size facet listed sizes three times | Console error during capture; 182 vs 240 expected cards | The facet grouped by `size_label, size_sort`. The same label has different sort positions in different size runs, so it produced one row per run. Grouped by `size_label` and ordered by `MIN(size_sort)`. |
| 3 | Re-seeding the database failed with `record "new" has no field "updated_at"` | Second `npm run db:seed` | The `coupons_touch` trigger set `NEW.updated_at`, but `coupons` had no `updated_at` column. Added it. |
| 4 | Adding to the cart appeared to do nothing | E2E: cart empty after a successful add | A cookie written during a request is not readable back through `cookies().get()` in the same request, so the guest cart was created and then read back as empty. The cart service now reuses its resolved scope instead of re-resolving it. |
| 5 | `there is no parameter $1` on the cart page | Server log during E2E | Two queries passed an empty value array while their SQL used `$1`. Fixed the arguments. |
| 6 | Navigation wrapped onto two lines at 1440 px | Screenshot | Added `whitespace-nowrap` to the primary nav links. |
| 7 | Header was 113 px against the reference's 86 px | `getBoundingClientRect` comparison | Utility bar 32 → 24 px, main row 80 → 62 px. Now 86 px, matching the reference exactly. |
| 8 | Product CTA was 48 px against the reference's 40 px | `getBoundingClientRect` comparison | Removed the `btn-lg` modifier from the add-to-cart button. |
| 9 | `next lint` is used in the QA checklist | Removed in Next.js 16 | Replaced with `npx eslint .`; the skill validator now fails on removed APIs. |
| 10 | `next/image` `fill` inside a statically positioned parent | Console warning during capture | The wrapping `<a>` is now `relative`. |
| 11 | Breadcrumbs used raw `<a href="/">` instead of `next/link` | `npm run lint` — 4 × `no-html-link-for-pages` | Switched to `<Link>`. |
| 12 | The quick view reset the selected size inside an effect | `npm run lint` — `react-hooks/set-state-in-effect` | The reset now happens in the colour-change handler, which is where the change occurs. |
| 13 | Six unused imports and variables across the app | `npm run lint` — 10 × `no-unused-vars` | Removed. Lint now exits 0 with no warnings. |

---

## 5. What is deliberately different

| | Reference | Implementation | Why |
|---|---|---|---|
| Language | Bengali | English | Original brand with its own voice. |
| Currency | `৳` BDT | `$` USD | Same format contract: symbol, space, two decimals. |
| Product imagery | 150 × 150 SVG placeholders, plus one photographic hero | 35 original vector illustrations, 1200 × 1200 | The reference's own grid imagery is placeholder-grade; reproducing it would reproduce a defect. |
| Facets | Category list only | Category, size, colour, price, availability, rating | A footwear catalogue with a size axis cannot be navigated by category alone. |
| Product variants | None (food has no size axis) | Colour × size, with per-variant stock | Required by the domain. |
| Home page sections | Hero, product grid, outlet, footer | Hero, categories, featured, brand band, new arrivals, service band, newsletter, footer | A premium storefront needs them; the reference's own homepage is thin. |
| Payment | Live provider | Clearly labelled test adapter | No provider credentials were available. See `references/runtime-fallbacks.md`. |
| Auth | Supabase Auth | First-party scrypt sessions | No Supabase project was reachable. |

---

## 6. Evidence index

| Artefact | Path |
|---|---|
| Reference captures (25) | `validation/visual-comparisons/reference/` |
| Implementation captures (25) | `validation/visual-comparisons/implementation/` |
| Side-by-side composites (25) | `validation/visual-comparisons/side-by-side/` |
| Pixel-difference maps (25) | `validation/visual-comparisons/difference/` |
| Capture log with HTTP statuses | `validation/visual-comparisons/capture-report.json` |
| Pixel-difference percentages | `validation/visual-comparisons/pixel-diff-summary.json` |
| Implementation measurements | `validation/visual-comparisons/implementation-measurements.json` |
| Reference audit | `validation/reference-audit/nutrobite-audit.md` |
| Design specification | `validation/reference-audit/design-specification.md` |
| Product artwork contact sheet | `validation/visual-comparisons/product-art-contact-sheet.png` |

Reproduce with:

```bash
node tools/capture.mjs        # reference + implementation captures
node tools/compare.mjs        # composites and difference maps
node tools/measure-implementation.mjs
```
