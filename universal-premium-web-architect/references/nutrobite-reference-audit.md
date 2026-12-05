# Reference Audit — nutrobite.com

A worked example of how to study a reference site and turn what you observe into
**reusable patterns** rather than copied content.

**Target:** <https://nutrobite.com/> (Bangladesh)
**Studied:** homepage, `/shop/`, `/shop/page/2/`, `/product/luxury-nut-clusters/`, header, footer
**Method:** Clean Room — public pages only, as a visitor. No source inspection, no auth bypass, no scraping of protected endpoints.

> **IP boundary — read this before reusing anything here.**
> NutroBite is used here as a *structural and behavioral* reference only. Do **not**
> reuse its logo, product photographs, original Bengali/English copy, customer
> testimonials, contact details, or any proprietary code. Recreate the *layout
> patterns and interaction behaviors* with original branding, original content, and
> licensed or generated imagery. The audit below describes patterns in the agent's
> own words.

**Evidence legend:** `[observed]` = visible in the fetched page ·
`[inferred]` = strongly implied by the evidence · `[unknown]` = not determinable
without deeper inspection.

---

## 1. Observed elements

### 1.1 Utility bar (top strip) `[observed]`

- Left: an email link and a phone link. Only the pattern is recorded here — the
  reference site's own contact details are not republished.
- Right: a row of social icons (Facebook, Instagram, TikTok, Twitter, LinkedIn, YouTube).
- The bar is visually separated from the header below it.

### 1.2 Header `[observed]`

| Slot | Content |
|---|---|
| Left | Logo (PNG with transparency, duplicated in the DOM for retina) |
| Center-left | "All Categories" trigger opening a dropdown of product categories |
| Center | Search field with placeholder ("Search for:") and a submit control |
| Right | Cart link showing a **live monetary total** (`৳0.00` on an empty cart) |
| Far right | "Login" link to `/my-account/` |

### 1.3 Category navigation `[observed]`

- The dropdown lists ~7 top-level categories, each labelled **bilingual**:
  Bengali name followed by `|` and an English name (e.g. `ঘি ও তেল | Ghee & Oil`).
- A **second, horizontal category strip** appears below the header, repeating the same
  categories. The same list therefore appears in three places: dropdown, strip, and footer.
- Category links point to `/product-category/<slug>/` where the slug is the
  percent-encoded Bengali name.

### 1.4 Homepage `[observed]`

- A single wide hero image (product/lifestyle banner, `1200x800`).
- Immediately after: a section headed **"সকল পণ্য" ("All Products")** showing a
  product grid.
- No visible editorial sections, no feature strip, no statistics band, no pricing
  comparison, no FAQ block on the homepage.

### 1.5 Product card `[observed]`

Each card contains, in order:

1. **Square product image** (300×300) with an **alternate image** that appears on hover.
2. **Title** linking to the product page.
3. **Price** rendered as `৳590.00` — symbol, integer, two decimals, thousands separator.
4. A **"+" add-to-cart** control (a small circular button, `?add-to-cart=<id>`).
5. A **"Quick View"** link that opens an in-page modal (`#quick-view`).
6. On discounted items: a **percentage badge** (`-21%`, `-23%`) and the original price
   struck through with the sale price below.

### 1.6 Shop / category listing `[observed]`

- Result counter: **"Showing 1–12 of 29 results"**.
- A **"Filter"** toggle (collapsed by default).
- **"Browse"** category list (11 categories — note this list is *longer* than the
  header's 7, so the header menu is a subset).
- **"Filter by price"**: Min price / Max price inputs plus a `Filter` button; the
  applied range is echoed as `Price: —`.
- **Pagination**: numbered `1 2 3` plus a next arrow, linking to `/shop/page/N/`.
- Products are rendered in a **3-column grid on desktop**.

### 1.7 Product detail page `[observed]`

- **Breadcrumb**: `Home / All / <Product Name>`.
- **Gallery**: one main image with a zoom affordance (`#product-zoom`) plus a
  thumbnail strip of two images (one primary, one alternate product).
- **Title**, **price** (`৳990.00`), a **quantity** control, and an **Add to cart** button.
- **SKU** displayed (`SKU: ccc001`) — useful, and worth copying as a pattern.
- **Categories** line listing the product's categories.
- **Social share row**: WhatsApp, Facebook, Twitter, email, Pinterest, LinkedIn.
- **Description tab** (`#tab-description`) with rich text, emoji, and a WhatsApp
  order number embedded in the copy.
- **Related products** grid (6 items) reusing the same card component.

### 1.8 Customer account `[observed]`

- Single `Login` entry point at `/my-account/`. Registration is part of the account
  surface rather than a separate marketing page.

### 1.9 Footer `[observed]`

- **Outlet location block** with a street address and a different phone number from
  the header's.
- Two link columns: **For Customer** (Contact, Refund and Returns Policy, FAQ, Blog,
  Corporate Deal) and **Company** (About, Terms & Conditions, Privacy Policy, Career,
  Outlet).
- A "Like Us On Facebook" widget area.
- Copyright line with the current year and a "Design & Developed by \<agency\>" credit.

### 1.10 Pricing and currency `[observed]`

- Currency symbol `৳` (Bengali taka), formatted with thousands separators and two
  decimals: `৳1,250.00`.
- Discounts are shown as an absolute percentage, not a derived amount.
- Screen-reader text spells out the comparison ("Original price was: … Current price is: …").

---

## 2. Interaction behavior

| Interaction | Behavior | Confidence |
|---|---|---|
| Category dropdown | Opens from the header "All Categories" trigger and lists top-level categories | `[observed]` |
| Add to cart from grid | The "+" button adds directly via a query parameter (`?add-to-cart=<productId>`) | `[observed]` |
| Quick View | Opens an in-page modal anchored at `#quick-view` without navigating away | `[observed]` |
| Image hover | Card swaps to the alternate image on hover | `[observed]` |
| Cart total | The header cart shows a running monetary total, updated as items are added | `[observed]` |
| Price filter | Min/max inputs plus an explicit `Filter` submit; result count and grid update | `[observed]` |
| Pagination | Numbered pages plus next arrow, server-routed (`/shop/page/N/`) | `[observed]` |
| Gallery zoom | Clicking the main image opens a zoom view (`#product-zoom`) | `[observed]` |
| Sticky header | The header/nav appears twice in the DOM (header + category strip) and is positioned to persist on scroll | `[inferred]` |
| Account state | Header shows "Login" for anonymous visitors; authenticated state swaps to an account link | `[inferred]` |
| Variant selection | **No variant/size/color selection is exposed on this site** — products are simple single-variant items | `[observed]` |
| Reviews on PDP | **No product reviews or rating display is visible on the product page** | `[observed]` |
| Wishlist | **No wishlist control is visible** | `[observed]` |

### Defects observed

- The footer logo resolves to a **`blob:http://localhost/...` URL** — a broken image
  caused by a client-side canvas/export path. Real defect; do not replicate.
- The category list is inconsistent between the header dropdown (~7) and the shop
  "Browse" list (~11). Real inconsistency.
- Category slugs are percent-encoded Bengali strings. Functional, but poor for
  SEO, sharing and analytics. Use ASCII slugs with a locale prefix.
- Prices appear on cards in two different formats (plain `৳590.00` vs strikethrough
  + current price) depending on whether the item is discounted.

---

## 3. Page structure

```
Utility bar ............ email · phone · social icons
Header ................. logo · All Categories dropdown · search · cart total · login
Category strip ......... horizontal repeat of top-level categories
──────────────────────────────────────────────────────────────────────────────
Homepage
  Hero ................. single wide image banner
  All Products ......... product grid (card component reused)
──────────────────────────────────────────────────────────────────────────────
Shop / Category
  Breadcrumb
  Result count ......... "Showing 1–12 of 29 results"
  Filter ................ collapsed panel: category list + price min/max
  Grid ................. 3-column desktop product grid
  Pagination ........... 1 2 3 + next
──────────────────────────────────────────────────────────────────────────────
Product detail
  Breadcrumb
  Gallery .............. main image + zoom + thumbnail strip
  Buy box .............. title · price · quantity · Add to cart · SKU · categories
  Share row ............ WhatsApp · Facebook · Twitter · email · Pinterest · LinkedIn
  Description tab
  Related products ..... 6 cards
──────────────────────────────────────────────────────────────────────────────
Footer
  Outlet location ...... address · phone · social
  Link columns ......... For Customer · Company
  Social widget · copyright · agency credit
```

---

## 4. Reusable design patterns

These are the patterns worth carrying into a new build. They are described
generically — the wording, colors and imagery must be original to your brand.

1. **Utility bar above a utility header.** Contact + social separated from
   navigation. Cheap to build, widely expected by ecommerce buyers.
2. **Category dropdown + horizontal strip.** Redundant on desktop, but redundancy is a
   deliberate choice here: it shortens the path to a category for both browsers and
   scrollers. If you adopt it, make the two lists **identical** and drive both from
   one source.
3. **Card with hover image swap.** A second image on hover communicates material,
   angle or packaging without a click. Use only when a genuinely different second
   image exists.
4. **Percentage discount badge.** Compute from the actual regular vs current price,
   server-side, and render the badge and the struck-through price from the same
   numbers.
5. **Quick View modal.** Lets a shopper judge a product without leaving the grid —
   a real conversion lever on mobile, where the grid is the primary surface.
   **Include variant selection inside Quick View** when products have variants; this
   reference does not, which is a limitation of a simple-product catalog.
6. **Live cart total in the header.** Always visible, updates without navigation.
7. **Result count + collapsed filter + pagination.** The count builds trust and
   prevents the "is this everything?" doubt. Keep the filter collapsed by default on
   desktop and open it by default on mobile.
8. **SKU on the product page.** Supports support conversations and order lookups.
9. **Breadcrumbs.** Three levels maximum. They double as a navigation affordance and
   as structured data.
10. **Related products reusing the card component.** One component, three surfaces
    (grid, quick view, related). This is the single strongest structural pattern here.
11. **Two-column footer split by audience.** "For Customer" vs "Company" reduces
    cognitive load versus one long link list.
12. **Share row that includes WhatsApp.** For regional audiences, include the
    channels they actually use.

---

## 5. Responsive observations

`[observed]` on the fetched markup; `[inferred]` for behavior that follows from the
component structure.

- The desktop grid is **3 columns**; expect 2 at tablet and 1–2 at phone widths.
- The utility bar and the header both render as stacked rows on narrow screens.
- The category strip is present in the markup at all widths — on mobile it is very
  likely collapsed behind the menu trigger, or it would overflow. **Verify this in a
  browser before copying it.**
- The filter panel is collapsed by default, which is the mobile-safe choice.
- Image assets are served at responsive sizes (`300x300` thumbnails,
  `600x600`/`1200x1200` on product pages), so a responsive `srcset` pipeline exists.
- Cart, search and login all collapse into the header on small screens.

**Verification gaps:** no device-width screenshots were captured during this study;
mobile-specific behavior (menu drawer, sticky behavior, filter sheet) is `[inferred]`.
Capture real screenshots at 360/390/768 px before replicating.

---

## 6. Design strengths

- **Clear product-forward focus.** The homepage gets to the catalog immediately;
  a shopper sees what is for sale within one scroll.
- **Consistent pricing display.** The format (`৳` + grouped digits + 2 decimals) is
  uniform and easy to scan.
- **Reusable card component.** One component serves grid, quick view and related
  products — less drift, less code, consistent visuals.
- **Honest discount presentation.** Regular and current price are both shown.
- **Real depth of catalog.** 29 products across 11 categories gives filters something
  to do, and the browse-by-category list doubles as on-page SEO.
- **Bilingual category naming.** Bengali + English in one label serves a local
  customer and an international one simultaneously.
- **Clear policy surface.** Refund/returns, terms, privacy, FAQ and corporate deals
  are all first-class pages.

---

## 7. Potential improvements

Opportunities to beat the reference — not defects to copy.

| Area | Opportunity |
|---|---|
| Homepage | Add a value-proposition section, featured collections and a trust/USP strip. The reference has exactly one section above the grid. |
| Navigation | Drive the dropdown and the strip from one source so they cannot diverge. Use ASCII slugs (`/category/ghee-oil`) instead of encoded Bengali. |
| Product media | The gallery has 2 images. A real brand uses 4–8 per product with alt-texted close-ups. |
| Variants | No size/color/weight selection exists. Any catalogue with variants must build it — see `references/footwear-ecommerce-blueprint.md`. |
| Reviews | No product reviews or ratings on the PDP. Adding verified purchase reviews is a significant conversion and SEO advantage (and enables `aggregateRating` structured data — **only with real data**). |
| Wishlist | Absent. A wishlist is cheap and raises return visits. |
| Cart drawer | The header shows a total but there is no visible slide-out cart. A drawer lets shoppers keep browsing without losing the grid. |
| Performance | The header and navigation are duplicated in the DOM. Rendering them once and reusing the data reduces bytes. |
| Accessibility | The filter panel, dropdown and modal need real ARIA semantics, focus management and keyboard support — verify, do not assume. |
| Broken asset | The footer logo's `blob:` URL must be replaced with a real asset. |
| Mobile | Capture and compare real mobile screenshots; the sticky-nav behaviour is unverified. |
| SEO | Add structured data, per-category meta, and clean slugs. |
| Analytics | No visible analytics or event tracking. Add a privacy-conscious analytics and conversion-event plan. |

---

## 8. Features that need new implementation (not assumptions about the reference)

The reference is a **simple-product WooCommerce catalog**. The following are *not*
present and must be designed and built from scratch — do not infer them from this site:

1. **Variants and variant-level stock** (sizes, colors, weights) with server-validated
   selection before add-to-cart.
2. **Server-authoritative pricing** — recompute every total on the server; the
   reference's `?add-to-cart=<id>` pattern does not prove totals are safe.
3. **Order lifecycle** — statuses, fulfillment, shipment tracking, notifications.
4. **Payments and webhooks** — none are visible on the public site.
5. **Customer accounts beyond login** — order history, addresses, wishlist.
6. **Reviews and ratings** — no trust-signal layer exists on products.
7. **Coupon/discount engine** — badges exist, but the rule engine behind them is not
   observable.
8. **Admin dashboard** — entirely unobservable from the public site; design it from
   `references/admin-dashboard-blueprint.md`.
9. **Tax, shipping rules, returns workflow** — policy pages exist, but the engine
   behind them does not.
10. **Search** — a search input is present, but relevance, ranking, typo tolerance and
    empty-state behavior are unobservable.
11. **Inventory** — no stock levels are exposed; a real build needs stock at variant
    granularity with movement history and low-stock alerts.
12. **Analytics, consent and cookie handling** — no evidence either way.

---

## 9. How to use this audit

1. **Read it as a pattern catalogue**, not a specification. Every pattern in §4 is
   optional; every gap in §8 is optional too.
2. **Do not reproduce the identity.** Original name, original logo, original palette,
   original copy, original images, original testimonials. Use your own brand voice.
3. **Adapt, then verify.** After building, screenshot your result at 360/390/768 px and
   compare the *structure* (order of blocks, information density, affordance placement)
   against the reference — not the pixels.
4. **Do not infer from a static fetch.** Interaction behavior in §2 is mostly
   `[inferred]`. If you have browser automation, confirm the cart flow, quick view and
   filter behavior live before you rely on them.

Related: `references/rea-and-craft-anything-workflow.md` (how to produce an audit like
this), `references/ecommerce-blueprint.md` (what a modern version of this catalog
needs), `references/design-system-playbook.md` (how to derive an original identity).
