# NutroBite Reference Audit

**Target:** https://nutrobite.com/
**Method:** In-app browser inspection (DOM/computed-style extraction via `page.evaluate`), Clean Room mode.
**Date:** 2026-11-30
**Operator note:** Only publicly reachable, visitor-visible state was inspected. No login was attempted, no
access control was bypassed, no private or administrative surface was probed. No source code, stylesheet
or asset was copied; all findings are recorded as *observable behaviour and measured geometry*.

**Tool status**

| Tool | Status | Evidence |
|---|---|---|
| Reverse Engineer Anything (`rea-agents`) | **Not executed** | npm package `rea-agents@7.0.0` resolves on the registry, but the tool's MCP/CLI workflow requires an agent-side MCP registration step that was not performed in this environment. No REA output is claimed. |
| Craft Anything (`craft-anything-cli`) | **Not executed** | The project is a Rust workspace requiring Rust >= 1.97 and a local `cargo install`, or a prebuilt release binary. Neither the toolchain nor the release binary was provisioned. Its documented commands (`craft-anything-cli commands`, `craft-anything-cli rebuild <url> "<request>"`) are recorded here as *documented but unverified*. |
| In-app browser (Chromium) | **Executed** | Every measurement below was taken from the live DOM with `getComputedStyle` / `getBoundingClientRect`. |
| Playwright + Chromium | **Executed for capture** | Used to capture matched-viewport screenshots of the reference and the implementation (see `../visual-comparisons/`). |

**Disclosure:** the two optional reverse-engineering CLIs were *not* successfully executed. All reference
evidence in this document was collected by direct browser inspection instead, which is the documented
fallback in `references/rea-and-craft-anything-workflow.md`. Nothing in this repository claims REA or
Craft Anything was used.

---

## 1. What NutroBite is

A **Bengali-language grocery / specialty-food storefront** for the Bangladeshi market.

| Attribute | Observed value |
|---|---|
| Language | Bengali (primary navigation, section headings, product names), English (secondary nav labels, footer) |
| Currency | BDT, rendered with the `৳` glyph, space separator, two decimals — e.g. `৳ 700.00` |
| Category | Food: ghee & oil, spices, pickle, honey, nuts, jaggery, peanut butter |
| Platform | WooCommerce (WordPress) theme — visible in class names such as `woocommerce-loop-product__link`, `woocommerce-Price-amount`, `woocommerce-ordering`, `widget_product_catego` |
| Header height | **86 px** (measured, `header` bounding box) |

---

## 2. Header

### 2.1 Top utility bar
- Height: ~28 px. Background: near-black (`#1a1a1a`-class), text in a light colour.
- **Left:** a `mailto:` link and a `tel:` link, each preceded by an icon. The
  reference site's own contact details are not republished — only the pattern is
  recorded.
- **Right:** six social icons (Facebook, Instagram, TikTok, YouTube, LinkedIn, Pinterest).

### 2.2 Main header row
| Slot | Content | Measured |
|---|---|---|
| Logo | Leaf mark + wordmark, left aligned | rendered 56 x 56 px, source 500 x 500 px |
| Category switcher | `All Categories` + chevron | left of the nav, opens a mega-menu of the 7 top categories |
| Primary nav | 6 category links, Bengali with English sub-labels on some | horizontal, single row |
| Utilities (right) | Search icon, cart link showing `৳ 0.00`, cart icon | cart is a link to `/cart/` |

- The header sits on a **pale, softly blurred photographic band** (a light cream/green wash), not flat white.
- Sticky behaviour: **not observed** — the header scrolls with the page.

### 2.3 Navigation taxonomy (observed, 7 top-level)
1. যশোরের খেজুরের গুড় — Jessore Jaggery & Natural Sweets
2. ঘি ও তেল — Ghee & Oil
3. মশলা ও রান্নার উপকরণ — Spices Powder
4. আচার — Pickle
5. মধু ও মৌচাকজাত পণ্য — Honey & Bee Products
6. স্বাস্থ্য সচেতন খাবার — Healthy Foods
7. বাদাম — Nuts & Dry Fruits

Plus an undifferentiated `All Categories` entry pointing at `/shop/`.

---

## 3. Homepage

Observed top-to-bottom order:

1. **Hero** — a single full-width promotional image (source 1200 x 800 WebP) rendered at
   **1160 x 500 px** (aspect ≈ 2.32 : 1). The image is a product-family lineup with a headline
   (`Good Food, Real Bite`) burned into the artwork. No carousel dots, arrows or copy controls were
   observed in the DOM of the first frame.
2. **All Products** — `h2` `সকল পণ্য`, followed by the product grid (no separate category-strip section
   was observed between the hero and this heading).
3. **Product grid** — 4 columns; see §4.
4. **Outlet Location** — `h3`, a store/outlet block.
5. **Footer** — see §8.

> **Observation:** the homepage is comparatively thin. Only one hero and one product grid are present
> before the footer. There is no observed trust-bar, no observed feature strip, no observed
> testimonials section and no observed brand-story band. This is recorded as an *observation about the
> reference*, not as a defect.

### 3.1 Homepage spacing
- Hero top edge to the first `h2`: ~60 px of clear space.
- `h2` "সকল পণ্য" is **centred** and flanked by short horizontal rules on both sides
  (rule + label + rule pattern, visible in the screenshot at y≈695).

---

## 4. Product grid (shop + homepage)

### 4.1 Geometry — measured at a 1265 px viewport
| Quantity | Value |
|---|---|
| Content container width | **1190 px** (`.container.flex-row`, x = 37) |
| Sidebar width | **268 px** (`.widget_product_catego`, x = 52) |
| Gap between sidebar and grid | **30 px** (sidebar ends x = 320; first card image x = 350) |
| Columns | **4** |
| Product image box | **201 x 201 px** — square, 1 : 1 |
| Column pitch | **221 px** (image x positions: 350, 570, 791, 1012) |
| Column gap | **20 px** |
| Grid right edge | x = 1213 |
| Products per page | **12** of 29 ("Showing 1–12 of 29 results") |

### 4.2 Product card anatomy (measured, `div.product-small.box` = 201 x 272 px)
```
div.col-inner                      201 x 309   (includes the hover tools strip)
  div.product-small.box            201 x 272
    div.box-image                  201 x 201   (square image)
      img.lazy-load.show-on-hover  201 x 201
      div.image-tools.grid-tools   201 x 34    (hidden until hover)
        a.quick-view               201 x 34    (bg #000, text #f1f1f1, 13.6 px, 700)
        a.add-to-cart-grid         24 x 30     (circular "+" icon, 10.88 px, 700)
    div.box-text.box-text-products 201 x 71
      div.title-wrapper            181 x 23    (padding 10.08/10/20.16)
        p.name.product-title      181 x 23    (14.4 px)
          a.woocommerce-loop-product__link  (14.4 px, #111)
      div.price-wrapper            181 x 14
        span.price                                (14.4 px)
          span.woocommerce-Price-amount.amount   (14.4 px, 700, #111)
            bdi > span.woocommerce-Price-currencySymbol
```
- **Card title**: 14.4 px, weight 400, colour `#111`.
- **Card price**: 14.4 px, amount weight **700**, colour `#111`, currency glyph rendered as a separate
  nested span.
- **Discount badge**: circular, 35 x 20 px measured on the text node, text e.g. `-21%`, white on the
  brand amber, positioned at the **top-left corner of the image**.
- Discounted cards show the struck-through original price above the current price
  (`৳ 1,250.00` struck through, `৳ 990.00` bold below).
- **No wishlist / compare control was observed** on grid cards (`[class*=wishlist]`,
  `[class*=compare]`, `[class*=heart]` all returned empty).

### 4.3 Grid hover behaviour
- On hover the image gains `show-on-hover` lazy-load swap (a second, alternate image).
- A full-width **black "Quick View" bar** (34 px tall) slides over the bottom of the image area, with a
  small circular "+" add-to-cart icon at its left.

---

## 5. Shop / listing page (`/shop/`)

Top-to-bottom:
1. Breadcrumb `Home / Shop` — 18.4 px, weight **700**, colour `#222`.
2. Right-aligned result count `Showing 1–12 of 29 results` + a **sort `<select>`**.
   - Select: height **38 px**, border `0.8px solid #ddd`, radius **0**, padding `0 21px 0 11px`,
     font-size 15.05 px, class `search_categories resize-select mb-0`.
3. Two-column body: **sidebar (268 px)** + **grid (4 columns)**.
4. Sidebar: heading `Browse`, then a flat category list — **All**, then 10 named categories.
   Each entry is a full-width row separated by a 1 px rule. **No price/attribute filters, no
   checkboxes, no colour swatches were observed** — category list only.
5. Product grid as §4.
6. Pagination: **not observed** on the first screen (the page shows 12 of 29).

---

## 6. Product detail page (`/product/chocolate-gur/`)

### 6.1 Layout
Two columns, **565 px + 565 px**, separated by a 30 px gap, starting at x = 52 / x = 647.

| Element | Measured |
|---|---|
| Breadcrumb `Home / All` | 13.6 px, 700, `#222` |
| `h1` product title | **27.2 px**, 700, `#222` |
| Price | **24 px**, 700, `#333` |
| Quantity stepper | total width 88 px, height 40 px; input 24 px wide, bg `#f9f9f9`, colour `#666`, radius `100px 0 0 100px` (pill on the left only); the `+`/`−` buttons complete the pill on the right |
| **Add to cart** | `bg rgb(252, 180, 20)` = **`#FCB414`**, colour `#fff`, **radius 100px (full pill)**, height **40 px**, padding `0 18.6px`, font 15.52 px **700**, letter-spacing 0.466 px, width 129 px |
| SKU / Category meta | 13.6 px, `#222` — `SKU: NB-GUR-CHC-1KG`, `Category: All`, separated by a 1 px rule |
| Share row | 6 circular outlined icons, ~34 px each (Facebook, Twitter, Email, Pinterest, LinkedIn) |
| Main image | **565 x 565 px** square; natural 474 x 474 |
| Thumbnails | **125 x 125 px**, two visible, left-aligned under the main image |
| Zoom control | circular button, bottom-left of the image, ~34 px |
| Tabs | `Description` / `Additional information` (WooCommerce product tabs) |
| Related products | `h2` `Related products`, product grid follows |
| Outlet Location | `h3` block below related products |

> **Observation:** the product summary column contains **no variant selector** and **no rating block**.
> Food SKUs have no size axis, so neither exists on the reference. The footwear adaptation must add
> size, colour and fit controls — this is a genuine category difference, not a fidelity defect.

---

## 7. Cart, account and other routes

| Route | Status | Observed |
|---|---|---|
| `/cart/` | 200 | Linked from the header cart link. Empty-cart state not captured (the audit did not add an item). Cart link in the header renders `৳ 0.00` on an empty cart, confirming live totals. |
| `/my-account/` | 200 | Linked from the header. Account area exists. |
| `/checkout/` | 200 | Reachable. |
| `/about/`, `/contact/`, `/faq/`, `/blog/`, `/outlet/`, `/corporate-deal/`, `/career/` | 200 | All present in the footer. |
| `/terms-conditions/`, `/privacy-policy/`, `/refund_returns/` | 200 | Present in the footer. |

### 7.1 Footer (observed)
Four link columns plus a payment/credit area. Footer links observed, in DOM order:
`01927-478709` (tel) · Contact · Refund and Returns Policy · FAQ · Blog · Corporate Deal · About ·
Terms & Conditions · Privacy Policy · Career · Outlet · About · Contact · FAQ ·
`Quantum IT System` (attribution link to the agency that built the site).

The footer contains two `h3` blocks: `Outlet Location` and `Nutrobite`.

---

## 8. Responsive behaviour

> Full multi-viewport capture is in `../visual-comparisons/` (1440x900, 1920x1080, 768x1024,
> 390x844, 360x800) and was produced with Playwright at matched viewports.

Structural expectations confirmed by the fluid grid:
- The 4-column grid is a fixed-column WooCommerce grid; at narrower widths it collapses by the
  theme's responsive rules. Exact per-breakpoint column counts are recorded in the capture folder.

---

## 9. Design strengths of the reference

1. **A single, unmistakable accent.** One warm amber (`#FCB414`) is used for every primary action,
   every discount badge and nothing else. The result is immediate brand recognition.
2. **Pill geometry everywhere.** Buttons, quantity steppers and the search field are all fully
   rounded. Nothing in the UI has a sharp corner, which is what makes the site read as "friendly
   premium" rather than "generic e-commerce".
3. **A restrained, highly legible type system.** A single geometric family (Quicksand) carries the
   entire interface with weight doing the hierarchy work.
4. **Consistent product module.** The same 201 px square image + title + price module repeats
   everywhere — grid, homepage, related products — so the shopper learns it once.
5. **Hover as a reveal.** The dark Quick View bar and the alternate image swap keep the grid calm
   until the shopper engages.

## 10. Weaknesses of the reference (relevant to the adaptation)

1. **Category list only.** The sidebar offers no price, size, colour or rating filters. A premium
   footwear store with a size axis needs real faceted filtering.
2. **No variant model.** No sizes, no colours, no per-variant stock, no size chart, no fit guidance.
3. **No product ratings.** Reviews are not surfaced on the grid or the product page.
4. **No wishlist.** Nothing to save a product for later.
5. **Placeholder product imagery.** Every grid product image resolved to a **150 x 150 SVG
   placeholder**, not photography. The reference therefore demonstrates *layout and composition*
   quality, not *asset* quality. The adaptation must not reproduce the placeholder grade; it must
   demonstrate the composition with real imagery.
6. **Thin homepage.** One hero and one grid.

## 11. Features that must be newly implemented for footwear

1. Size axis with **per-size inventory** and a server-enforced "size required" rule.
2. Colourway axis with colour-specific imagery.
3. Faceted filtering: size, colour, price, plus sorting and search.
4. Ratings and review display on grid and detail.
5. Wishlist.
6. Size chart and fit guidance.
7. Customer account with order history and addresses.
8. A working admin back-office with role-based access.

---

## 12. Confidence summary

| Finding | Confidence | Basis |
|---|---|---|
| Header geometry, nav taxonomy | **High** | Direct DOM + computed styles |
| Grid columns, card anatomy, price typography | **High** | Direct measurement |
| Accent colour `#FCB414` | **High** | Computed `background-color` |
| Product page layout and CTA spec | **High** | Direct measurement |
| Footer link inventory | **High** | Direct DOM |
| Per-breakpoint responsive column counts | **Medium** | Inferred from the fluid CSS + captures, not re-measured per breakpoint in-session |
| Cart page empty state | **Low / unknown** | Not captured — no item was added to avoid mutating a third-party site |
| Checkout field set | **Low / unknown** | Not inspected beyond HTTP 200 |
| NutroBite's admin dashboard | **Unknown** | Not public. **No claim is made about it.** |
