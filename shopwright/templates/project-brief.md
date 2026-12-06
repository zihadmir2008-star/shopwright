# Project Brief Template

**When to load this:** immediately after classifying the request, before any design or
code work. This is the artifact that turns your inferences into something checkable.

**How to fill it:** copy the blank form into the project as `docs/project-brief.md`.
Replace every `[bracketed slot]` with a real value. Where the request was silent, write
the default you chose and mark it in the Assumptions table. Read the worked example at
the end before you start — it shows the expected level of specificity.

**Definition of done for this artifact:** every slot filled, every assumption named,
at most three open questions, and the acceptance criteria section pointing at a real
file.

---

## 1. Blank form

```markdown
# Project Brief — [Brand name]

**Request:** "[the user's original sentence, verbatim]"
**Date:** [YYYY-MM-DD]
**Status:** [Draft | In build | Shipped]

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | [e.g. Footwear retail] | [what in the sentence implies this] |
| Website category | [e.g. Ecommerce storefront] | [why] |
| Primary archetype | [e.g. Shoes & footwear] | [from references/industry-archetypes.md] |
| Secondary archetype | [e.g. none / Editorial landing] | [why] |
| Business objective | [e.g. Sell footwear direct to consumers] | [the business goal] |
| Primary conversion action | [e.g. Add to cart → checkout] | [the one verb] |
| Target audience | [e.g. Urban men 25-40, mid-to-premium] | [evidence] |
| Price tier | [e.g. Premium] | [the modifier used] |
| Region / locale | [e.g. Bangladesh, English plus Bengali] | [if inferable] |

## 2. Brand and positioning

**Brand name:** [name]
**Positioning statement:** [For whom, what it does, why it is different — one sentence]
**Brand personality:** [3 adjectives, e.g. precise · grounded · understated]
**Design register:** [from the price-tier table in references/design-system-playbook.md]

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | [e.g. editorial, clinical, warm] | |
| Type direction | [display + body pairing and why] | |
| Palette direction | [hue anchor and why] | |
| Imagery direction | [subject, lighting, crop, treatment] | |
| Signature device | [the one repeated visual device] | |
| Motion personality | [e.g. slow and restrained] | |

**Anti-patterns to avoid:** [the specific generic look this project must not have]

## 4. Key user journeys

1. **[Journey name]** — [actor] → [steps] → [outcome]
2. …
3. …

## 5. Page inventory

### Public
| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | [Home] | | | No |

### Authenticated (customer)
| Route | Page | Purpose | Auth |
|---|---|---|---|
| `/account` | [Dashboard] | | Customer |

### Admin
| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | [Overview] | | `reports.read` |

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| [products] | | |

**Explicitly not modelled:** [things deliberately excluded, e.g. no reviews]

## 7. Backend architecture

- [Framework and version policy]
- [Auth provider]
- [Database]
- [Storage]
- [Deployment target]
- [Existing project constraints, if any]

**API surface:** [the route groups and their purpose]

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| [Stripe] | [payments] | [yes — not yet provided] | [Stubbed / Sandbox / Live] |

## 9. Security posture

- [Authentication approach]
- [Authorization model and roles]
- [Data protection notes]
- [Third-party trust boundaries]
- [Target verification level, e.g. ASVS L2]

## 10. Responsive and accessibility targets

- Breakpoints: [the set]
- Key viewports to review: [360, 390, 768, 1024, 1440, 1920]
- Accessibility target: [WCAG 2.2 AA]
- Performance targets: [LCP / INP / CLS]

## 11. Assumptions

| # | Assumption | Default chosen | Why it is safe | Reversible? |
|---|---|---|---|---|
| 1 | | | | Yes / No |

## 12. Open questions

> Maximum three. Ask only when a wrong guess would materially change the build or
> create irreversible work. For each, state the default you will use if the user does
> not answer.

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| 1 | | | |

## 13. Acceptance criteria

See [references/acceptance-criteria.md](../references/acceptance-criteria.md) and
[templates/qa-checklist.md](qa-checklist.md). The project-specific additions for this
archetype are:

- [ ] [criterion]
```

---

## 2. Worked example — "Build a premium shoe-selling website."

The following is a complete, filled brief. Note the specificity of §11 (assumptions)
and §12 (questions) — they are the parts that make the build auditable.

```markdown
# Project Brief — Ateliers Nordschuh

**Request:** "Build a premium shoe-selling website."
**Date:** 2026-11-30
**Status:** In build

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Footwear retail | "shoe-selling" names the object being sold |
| Website category | Ecommerce storefront | "selling" implies transactional, not brochure |
| Primary archetype | Shoes & footwear | Direct match in references/industry-archetypes.md |
| Secondary archetype | Editorial landing | A premium brand needs a story section for editorial content |
| Business objective | Sell footwear direct to consumers | No wholesale or B2B signal |
| Primary conversion action | Select size → add to cart → checkout | Sizing is the gating step in footwear |
| Target audience | Urban men and women 25–45, mid-to-premium, mobile-first | "Premium" plus typical footwear category behaviour |
| Price tier | Premium | The modifier "premium" |
| Region / locale | English primary, bilingual-ready | Not stated; a bilingual second locale is deferred until requested |

## 2. Brand and positioning

**Brand name:** Ateliers Nordschuh
**Positioning statement:** Handmade European footwear for people who keep their shoes
for a decade, priced above fast fashion and below luxury houses.
**Brand personality:** precise · grounded · understated
**Design register:** Premium — luxury rules plus one proof layer (materials, spec
table, guarantee)

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Editorial, quiet, material-led | Warm hospitality archetype traits, cooled |
| Type direction | Cormorant display + Inter body — high-contrast serif for craft, neutral sans for data | design-system-playbook type pairing |
| Palette direction | Cognac/tobacco hue anchor (H ≈ 45) for the brand ramp, near-neutral warm surface, single deep-green accent | Luxury without cold blue default |
| Imagery direction | Footwear in context on stone and linen; 3:4 crops; natural light; no white cyclorama | Premium footwear brands |
| Signature device | A material-specification strip on every product page (upper, lining, sole, construction) | One repeated device = designed, not assembled |
| Motion personality | Slow and restrained; 250 ms standard, no bounce | Price tier rules |

**Anti-patterns to avoid:** the generic dark-blue + gradient SaaS look; uniform 12 px
rounded cards; a centered hero headline over a busy gradient; a "+" add-to-cart button
that bypasses size selection.

## 4. Key user journeys

1. **Browse to purchase** — visitor → shop by category (Sneakers / Boots / Formal) →
   filter by size and colour → product page → select size → add to cart → checkout →
   order confirmation.
2. **Size-guided discovery** — visitor → size chart page → "find my size" guide →
   product page with the recommended size pre-highlighted.
3. **Account and reorder** — returning customer → sign in → order history → reorder a
   previous size → checkout.
4. **Support** — support agent → admin → order lookup by number → view fulfilment
   status → update status → customer notified.

## 5. Page inventory

### Public
| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Home | Brand + sell | Editorial hero, featured models, categories, materials story, size guide CTA | No |
| `/shop` | All products | Full catalogue | Filter sidebar, product grid, pagination | No |
| `/collections/[slug]` | Category | One collection | Hero, filtered grid, collection intro | No |
| `/products/[slug]` | Product detail | Sell one model | Gallery, price, colourway, size selector, spec strip, care, related | No |
| `/size-guide` | Size guide | Reduce size returns | Conversion tables, measuring guide, fit notes | No |
| `/search` | Search results | Find a model | Query, results, empty state | No |
| `/cart` | Cart | Review the basket | Line items, size summary, totals, checkout CTA | No |
| `/checkout` | Checkout | Pay | Contact, shipping, delivery method, payment, review | No |
| `/orders/[id]/confirmation` | Confirmation | Reassure | Order summary, next steps | No |
| `/pages/[slug]` | Content | About, shipping, returns, privacy, terms, FAQ | CMS body | No |

### Authenticated (customer)
| Route | Page | Purpose | Auth |
|---|---|---|---|
| `/account` | Dashboard | Entry point | Customer |
| `/account/orders` | Order history | Track and reorder | Customer |
| `/account/orders/[id]` | Order detail | Track one order | Customer |
| `/account/wishlist` | Wishlist | Saved models | Customer |
| `/account/profile` | Profile | Details | Customer |
| `/account/addresses` | Addresses | Shipping addresses | Customer |
| `/account/reviews` | My reviews | Review history | Customer |
| `/login`, `/register`, `/forgot-password` | Auth | Session | Public |

### Admin
| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | Overview | KPIs, charts, low stock | `reports.read` |
| `/admin/products` | Products | CRUD, variants, images | `products.read` / `.write` |
| `/admin/categories` | Categories | Tree management | `categories.read` / `.write` |
| `/admin/orders` | Orders | Status, fulfilment, refunds | `orders.read` / `.write` |
| `/admin/customers` | Customers | Profiles, order history | `customers.read` |
| `/admin/inventory` | Inventory | Variant-level stock, movements | `inventory.read` / `.write` |
| `/admin/coupons` | Coupons | Discounts | `coupons.read` / `.write` |
| `/admin/content` | CMS | Pages, banners, footer | `cms.read` / `.write` |
| `/admin/media` | Media | Library | `media.read` / `.write` |
| `/admin/reviews` | Reviews | Moderation | `reviews.moderate` |
| `/admin/staff` | Staff and roles | Access control | `staff.read` / `staff.roles` |
| `/admin/settings` | Settings | Store, currency, tax, shipping, payments | `settings.read` / `.write` |
| `/admin/audit` | Audit log | History | `audit.read` |

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| profiles | Customer and staff identity | → auth.users, user_roles |
| roles / permissions / user_roles | RBAC | user_roles → profiles |
| categories | Collection tree | self-referencing parent |
| products | A model | → categories, product_variants |
| product_variants | A sellable colourway × size | → products, inventory |
| product_images | Media | → products, product_variants |
| inventory | Stock per variant | → product_variants |
| inventory_movements | Stock ledger | → product_variants, orders |
| carts / cart_items | Basket | → profiles (nullable), product_variants |
| addresses | Shipping addresses | → profiles |
| orders / order_items | Purchases | → profiles (nullable), addresses snapshot |
| payments / payment_events | Payment state | → orders |
| refunds | Refunds | → payments, orders |
| shipments | Fulfilment | → orders |
| wishlists / wishlist_items | Saved models | → profiles, products |
| coupons / coupon_redemptions | Discounts | → orders |
| reviews | Ratings (purchaser-only) | → products, orders |
| cms_pages | Content pages | — |
| banners | Hero and promo slots | — |
| notifications | Customer notifications | → profiles |
| audit_logs | Admin action history | → profiles |
| store_settings | Store configuration | — |

**Explicitly not modelled:** no product-bundle entities, no gift cards, no subscription
plans, no physical-store locations (no store locator in scope).

## 7. Backend architecture

- Next.js App Router, React and TypeScript strict, all at the current stable release
- Tailwind CSS tokens, shadcn/ui primitives
- Supabase: Postgres, Auth, Storage (public `product-images` bucket)
- Server Actions for mutations; Route Handlers for the payment webhook
- zod validation at every boundary
- Vercel for hosting; Supabase for the managed backend

**API surface:** `/api/webhooks/[provider]` (public, signature-verified);
`/api/auth/confirm` (token exchange); everything else is a Server Action.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| Stripe | Card payments | Yes — not provided | Adapter written, sandbox unverified |
| bKash | Mobile wallet (BD market) | Yes — not provided | Adapter interface only |
| Resend | Transactional email | Yes — not provided | Stubbed |

## 9. Security posture

- Supabase Auth with email + password; 12-character minimum; email verification
  required before checkout.
- Server-enforced RBAC with 8 staff roles; permission checks on every admin action.
- RLS enabled on all exposed tables; staff checks via a pinned `security definer`
  helper.
- Prices, discounts, tax and stock recomputed server-side on every order.
- Payment webhooks signature-verified and idempotent.
- Target: OWASP ASVS 5.0.0 L2.

## 10. Responsive and accessibility targets

- Breakpoints: 40 / 48 / 64 / 80 / 96 rem
- Viewports to review: 360, 390, 768, 1024, 1440, 1920 px
- Accessibility target: WCAG 2.2 AA
- Performance: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1

## 11. Assumptions

| # | Assumption | Default chosen | Why it is safe | Reversible? |
|---|---|---|---|---|
| 1 | Single currency BDT, no multi-currency | BDT only | Adding a currency later is a data change, not a rewrite | Yes |
| 2 | One sales channel; no B2B wholesale portal | Consumer only | The request says "selling website" with no wholesale signal | Yes |
| 3 | Sizes are EU-based with UK/US conversion shown | EU primary | Conversion tables are display-only and easy to re-rank | Yes |
| 4 | Shipping is flat-rate within the country, free over a threshold | Flat + threshold | Real carrier rates require credentials the user has not provided | Yes |
| 5 | Reviews are from verified purchasers only | Purchaser-only | Reduces moderation load and avoids fake ratings | Yes |
| 6 | No customer wishlist sync across devices | Session-scoped | Sessions already exist; persistence is a small addition | Yes |

## 12. Open questions

| # | Question | Why it matters | Default if unanswered |
|---|---|---|---|
| 1 | Which payment providers should be live at launch — card only, or card plus bKash? | Determines which adapters to finish and test, and what credentials are needed | Card only (Stripe); leave bKash behind the same interface, unconfigured |
| 2 | Is free shipping over a threshold wanted, and at what amount? | Changes the shipping configuration and the checkout copy | Flat-rate shipping, no threshold |
| 3 | Should the size guide be a separate page or a panel on the product page? | Affects navigation and whether sizes can be pre-highlighted | Separate page, linked from the product page size selector |

## 13. Acceptance criteria

- [ ] A visitor can browse, filter by size and colour, open a product, select a size
      and complete a checkout in sandbox mode.
- [ ] Add-to-cart is blocked until a size is selected, and the server re-validates the
      selected variant's availability at add-to-cart and at checkout.
- [ ] Out-of-stock sizes are visibly disabled and cannot be added to the cart.
- [ ] Every admin action writes an audit log entry.
- [ ] The authorization matrix passes for all 8 staff roles.
- [ ] All six viewports reviewed with no overflow and no console errors.
- [ ] axe-core reports no serious or critical violations on the home, shop, product,
      cart, checkout and account pages.
```

---

## 3. Notes

- The brief is a **living document**. Update it when the user answers a question or
  changes direction, and record what changed.
- Keep it short. If a section is growing past a page, the detail belongs in the
  design-system document or the schema document.
- The brief is the first thing a reviewer reads to understand the build. Make it
  readable by someone who was not in the conversation.
