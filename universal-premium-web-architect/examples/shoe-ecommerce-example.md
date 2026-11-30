# Worked Example — "Build a premium shoe-selling website."

**This is the skill's own output for that request.** It shows the classification, the
design direction, the route map, the data model, the security decisions, the admin
surface, the journeys to test, the assumptions and the acceptance criteria.

It is a **plan and design record**, not a claim that an application was built and
deployed. The agent produces an equivalent artifact for the project it is building.

---

## 1. The request

> "Build a premium shoe-selling website."

One sentence. No pages, sections, colors, animations, tables or admin features were
specified. All of it is inferred below.

---

## 2. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Footwear retail | "shoe-selling" names the object sold |
| Website category | Ecommerce storefront | "selling" is transactional |
| Primary archetype | **Shoes & footwear** | Direct match in `references/industry-archetypes.md` |
| Secondary archetype | Editorial landing | A premium brand needs a craft/materials narrative |
| Business objective | Sell footwear direct to consumers | No wholesale or B2B signal |
| Primary conversion action | Select size → add to cart → checkout | Sizing gates the purchase in footwear |
| Target audience | Urban men and women 25–45, mid-to-premium, mobile-first | "Premium" plus typical category behaviour |
| Price tier | Premium | The modifier |
| Region | Not stated → English, single currency, single locale | Deferred until requested |

**Commerce mechanics** come from the footwear archetype; **visual traits** come from
the premium price tier. This split is the rule from
`references/industry-archetypes.md`: a premium footwear store must not look like a
grocery store.

---

## 3. Brand and design direction

**Brand:** *Ateliers Nordschuh* — handmade European footwear for people who keep their
shoes for a decade. Priced above fast fashion, below luxury houses.

**Personality:** precise · grounded · understated · material.

**The brand position determines the design:**

| Decision | Choice | Why |
|---|---|---|
| Register | Premium — luxury rules plus one proof layer | "Premium" asked for restraint, not spectacle |
| Palette | Cognac/tannin brand ramp (H ≈ 45), warm paper surface, single deep-green accent | Leather and tanning read as craft. The green accent signals natural materials without the cold-blue default |
| Type | Cormorant display + Inter body + JetBrains Mono for SKUs | High-contrast serif for craft, neutral sans for product data, mono for machine identifiers |
| Imagery | Shoes in context on stone and linen, natural light, 3:4 crops | Product-in-context beats a white cyclorama for handmade goods |
| **Signature device** | **A material specification strip on every product page** (upper, lining, sole, construction) | One repeated device is what makes a site look designed rather than assembled |
| Motion | Slow and restrained; 250 ms standard, no bounce | Premium register |
| Radius | Mixed — 12 px cards, 4 px spec strips | Uniform rounding is explicitly rejected |

**Anti-patterns to avoid:** the generic dark-blue SaaS look; uniform rounded cards; a
centred hero headline over a gradient; an "+" add-to-cart button that bypasses size
selection.

Full token values and contrast ratios: `templates/design-system-template.md` (worked
example).

---

## 4. Route map

### Public
| Route | Purpose | Notes |
|---|---|---|
| `/` | Brand + sell | Editorial split hero, featured models, collections, materials story, size-guide CTA |
| `/shop` | Full catalogue | Filter sidebar (size, colour, type, price), grid, pagination |
| `/collections/[slug]` | One collection | Sneakers / Boots / Formal / Sandals |
| `/products/[slug]` | Product detail | Gallery, price, colourway, **size selector**, spec strip, care, related models |
| `/size-guide` | Fit guidance | EU/UK/US conversion, measuring instructions, per-model fit notes |
| `/search` | Search results | Server-side, with an empty state |
| `/cart` | Basket | Line items with the chosen size, totals, coupon |
| `/checkout` | Checkout | Contact → shipping → delivery → payment → review |
| `/orders/[id]/confirmation` | Confirmation | Server-computed totals |
| `/pages/[slug]` | Content | About, shipping, returns, privacy, terms, FAQ |

### Customer account
`/account` · `/account/orders` · `/account/orders/[id]` · `/account/wishlist` ·
`/account/profile` · `/account/addresses` · `/account/reviews` ·
`/login` · `/register` · `/forgot-password`

### Admin
`/admin` (overview) · `/admin/products` · `/admin/categories` · `/admin/orders` ·
`/admin/customers` · `/admin/inventory` · `/admin/coupons` · `/admin/content` ·
`/admin/media` · `/admin/reviews` · `/admin/staff` · `/admin/settings` · `/admin/audit`

---

## 5. Key data entities

Only footwear-relevant models. **No generic product model with a "size" column** —
size is a real sellable axis with its own stock.

| Entity | Why it exists |
|---|---|
| `products` | A shoe model (the design). Carries category, brand story, care instructions, base price |
| `product_variants` | A **colourway × EU size** — the sellable unit. Carries SKU, price, weight |
| `size_runs` | Which sizes exist for a model, per colourway, with the conversion values |
| `product_images` | Per variant (colourway photography) and per model (editorial shots) |
| `inventory` | Stock per variant (i.e. per colourway × size) |
| `inventory_movements` | The stock ledger, with a reason |
| `products` ↔ `categories` | Men / Women / Kids, plus Sneakers / Boots / Formal / Sandals |
| `collections` | Curated sets: "New arrivals", "Best sellers", "Complete the look" |
| `orders` → `order_items` | Order items snapshot the size and colourway at purchase time |
| `reviews` | Purchaser-only ratings |

**Explicitly not modelled:** no `shoe_size` lookup table as a separate entity (the
conversion values live with the size run), no product bundles, no gift cards, no
subscriptions.

See `references/footwear-ecommerce-blueprint.md` for the full size-run model and
`references/database-design.md` for the DDL.

---

## 6. Backend and security decisions

**Stack:** Next.js 15 App Router · React 19 · TypeScript strict · Tailwind CSS v4 ·
shadcn/ui · Supabase (Postgres/Auth/Storage) · zod · Server Actions + one webhook
Route Handler · Vercel.

**Decisions and their reasons:**

| Decision | Reason |
|---|---|
| Size selection is **required** before add-to-cart | A shoe without a size is not purchasable. Enforced in the UI *and* on the server |
| The server re-validates the variant's availability at add-to-cart and at checkout | Stock changes between browsing and paying |
| Price is read from `product_variants.price_amount` at order time | The browser's price is never trusted |
| Out-of-stock sizes render disabled with an explanatory label | Better than hiding them, which hides demand |
| Size grid is keyboard navigable with per-size accessible names | "Size 42 EU — out of stock" must be announced |
| RLS enabled on all exposed tables; staff writes via a pinned `security definer` helper | Least privilege enforced at the data layer |
| Payment via the provider adapter interface; Stripe implemented, bKash interface only | Keeps the vendor swappable |
| Webhook signature verified, `provider_event_id` unique | Replay protection |
| Orders created by a `security definer` function called from a Server Action | The browser never inserts an order row |
| Reviews restricted to verified purchasers | Avoids fake ratings and protects `aggregateRating` structured data |

---

## 7. Admin surface

| Module | Footwear-specific content |
|---|---|
| Overview | Revenue, orders, low-stock **by size**, size-demand report |
| Products | Model + colourway + size matrix editor; per-variant pricing, stock, images |
| Categories | Men/Women/Kids and type collections; the tree with display order |
| Orders | Status, fulfilment, refunds; the order line shows the size chosen |
| Customers | Profiles, order history, sizes bought (drives size-chart accuracy) |
| Inventory | Stock per colourway × size; movements; low-stock thresholds **per size** |
| Marketing | Coupons, banners, featured models, new-arrivals ordering |
| CMS | Pages (including the size guide), banners, footer, navigation |
| Reviews | Moderation; verified-purchase badge |
| Staff & roles | Seven roles |
| Settings | Currency, tax, shipping, payment config, store details |
| Audit log | Every administrative action |

---

## 8. The five journeys to test

1. **Browse → filter by size → product → select size → add to cart → checkout →
   confirmation.** The end-to-end sale.
2. **Add to cart without selecting a size.** Must be blocked, on the client and on
   the server.
3. **An out-of-stock size.** Must be visibly disabled, unselectable, and rejected by
   the server if forced.
4. **Two customers buying the last pair of a size.** One succeeds; the second gets a
   clear out-of-stock message and the order is not created.
5. **A tampered checkout amount.** The server's computed total wins.

Plus the admin journey: sign in as a product manager → create a model with a size run
→ set stock → confirm it appears in the storefront at the right price → confirm the
audit log shows both actions.

---

## 9. Assumptions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | Single currency | One currency, no multi-currency | Yes — a data change |
| 2 | Consumer only | No wholesale/B2B portal | Yes |
| 3 | EU sizing with UK/US conversion shown | EU primary; conversion is display-only | Yes |
| 4 | Flat-rate shipping | Flat rate, no carrier integration | Yes |
| 5 | Reviews from verified purchasers only | Purchaser-only | Yes |
| 6 | Wishlist is session-scoped | Not persisted across devices | Yes |
| 7 | Single warehouse | One `location = 'default'` | Yes — the table supports more |

---

## 10. Questions that would be asked

Only three, because only three would materially change the build:

1. **Which payment providers at launch — card only, or card plus bKash?**
   *Why it matters:* determines which adapters are finished and which credentials are
   needed. **Default if unanswered:** card only; bKash behind the same interface,
   unconfigured.
2. **Free shipping over a threshold, and at what amount?**
   *Why it matters:* changes shipping configuration and checkout copy.
   **Default:** flat-rate shipping, no threshold.
3. **Size guide as a separate page or a panel on the product page?**
   *Why it matters:* affects navigation and whether a recommended size can be
   pre-highlighted. **Default:** separate page, linked from the size selector.

---

## 11. Acceptance criteria

**Catalogue**
- [ ] The shop grid filters by size, colour, type and price, and the result count
      updates.
- [ ] Every product page shows the size grid with per-size stock state and a link to
      the size guide.

**Sizing**
- [ ] Add-to-cart is blocked until a size is selected, and the server re-validates
      the variant at add-to-cart and at checkout.
- [ ] Out-of-stock sizes are visibly disabled and cannot be added.
- [ ] The size grid is keyboard navigable, and each size announces its state.

**Commerce**
- [ ] Totals are computed on the server and a tampered payload changes nothing.
- [ ] Order creation is idempotent — a double click creates one order.
- [ ] Two customers cannot both buy the last pair of a size.

**Admin**
- [ ] A product manager can create a model with a size run and stock, and it appears
      in the storefront at the right price.
- [ ] Inventory is manageable per colourway × size.
- [ ] Every admin action writes an audit log entry.

**Quality**
- [ ] The authorization matrix passes for all seven staff roles.
- [ ] All six viewports reviewed with no overflow and no console errors.
- [ ] axe-core reports no serious or critical violations on the home, shop, product,
      cart, checkout and account pages.
- [ ] No placeholder text, no fake testimonials, no fabricated ratings.

Related: `references/footwear-ecommerce-blueprint.md` ·
`references/ecommerce-blueprint.md` · `references/industry-archetypes.md` ·
`references/design-system-playbook.md` · `templates/project-brief.md`
