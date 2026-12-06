# Industry Archetypes — Classification & Routing Playbook

You are building for a user who gave you **one sentence**. This document turns that sentence into a build plan.

Work in three passes:

1. **Pass A — Classify.** Apply the procedure in Part A to extract the 14 classification fields.
2. **Pass B — Route.** Use the routing table (Part B) to pick one or a combination of the 20 archetypes and lock the design register.
3. **Pass C — Execute.** Open the matching blueprint(s) and build.

This file classifies and routes. It does **not** replace the deep blueprints: `references/ecommerce-blueprint.md`, `references/footwear-ecommerce-blueprint.md`, `references/admin-dashboard-blueprint.md`. Database, auth, payments, design system and SEO rules live in `references/database-design.md`, `references/authentication-and-rbac.md`, `references/payment-integration.md`, `references/design-system-playbook.md`, `references/seo-and-content.md`.

---

## Part A — Classification Procedure

Run these steps in order. Each step produces a field consumed by later steps. Do not skip to design; a wrong audience makes every later decision wrong.

### Step 1 — Parse the sentence into an actor and an intent

Split the sentence into:

| Element | Question | Example from "Build a premium shoe-selling website." |
|---|---|---|
| Actor | Who is the primary user? | Consumer shopper |
| Verb | What do they do? | Buy |
| Object | What is sold/served? | Premium shoes |
| Modifier | What quality/register? | Premium |
| Implied objective | What business result? | Sell shoes online, take payment |

If the sentence names no actor, assume the paying end-user (not the administrator).

### Step 2 — Name the industry

Map the object to one or more of the 20 archetypes in Part C. If the object fits two, apply the hybrid rule in Part D.

### Step 3 — Name the website category

| Category | Definition | Commerce? |
|---|---|---|
| Storefront | Transactional: product catalog, cart, checkout, payment | Yes |
| Marketplace | Multi-vendor: third-party sellers, listings, split settlement | Yes, conditional |
| SaaS application | Authenticated application, subscriptions, usage | No (subscription commerce) |
| Content site | Editorial: articles, media, subscription | No (unless paid content) |
| Brochure site | Corporate / portfolio / marketing presence | No |
| Operations console | Internal tool or admin surface | No |
| Booking surface | Availability + reservation + payment | Yes (deposit) |
| Learning platform | Courses, cohorts, progress, certificates | No |

### Step 4 — Derive the business objective

Choose the **one** primary objective; everything else is secondary. Write it as a measurable sentence.

- Transactional → "Visitor discovers a product and completes a paid checkout in under 5 minutes."
- Subscription → "Visitor starts a trial and converts to a paid plan without a sales call."
- Lead generation → "Visitor requests a quote / books a consultation."
- Retention → "Existing customer returns and reorders."
- Community → "Member posts, replies, and stays weekly."
- Editorial → "Reader reads three articles and subscribes."

### Step 5 — Derive the target audience

Record: age band, sophistication (technical or not), buying power, device split, motivation, and the objection that blocks conversion.

| Audience | Design consequence |
|---|---|
| Luxury / high-consideration | Big imagery, slow motion, generous whitespace, no discount banners |
| Mass-market / price-sensitive | Prominent pricing, comparison, stock urgency, coupons |
| Technical buyer | Specs, tables, benchmarks, API/schema details, dense layout |
| Mobile-first / impulse | Thumb-zone CTAs, one-page purchase, fast images |
| B2B procurement | Seat counts, quotes, SSO, invoice terms, PDF docs |

### Step 6 — List expected user actions

Write 5–9 concrete verbs in priority order (e.g. `discover → compare → add to cart → checkout → track`). Every later decision must serve the top three. If you cannot list five, you do not yet understand the request.

### Step 7 — Derive required public pages

Start from the archetype's page list, then delete pages that serve no action in Step 6 and add pages implied by the modifiers (premium → editorial/brand-story pages; multi-language → locale routes; B2B → quote page).

### Step 8 — Derive required private pages

Authenticated, non-indexed, `robots: noindex`. Account area, checkout, order history, saved items, saved addresses, settings, downloads, progress, member area — whichever the archetype needs. Admin is a separate surface (see `references/admin-dashboard-blueprint.md`).

### Step 9 — Derive admin features

Start from the archetype's admin list. Always include: authentication/roles, audit log, and settings. Add operational modules only when the archetype requires them.

### Step 10 — Derive business workflows

Name each stateful flow and its states. At minimum: product lifecycle, order lifecycle, account lifecycle, payment lifecycle. Record who may trigger each transition.

### Step 11 — Derive database entities

List entities with their owning side (merchant vs user) and the relation that connects them. Every entity must be justified by a workflow in Step 10 — otherwise cut it.

### Step 12 — Derive security requirements

Decide, explicitly:

- Who can read what, row by row (this becomes RLS policies in `references/database-design.md`).
- Which PII is collected and why; where it is stored; how it is deleted on request.
- Which roles exist and which actions each may perform (see `references/authentication-and-rbac.md`).
- Which third parties receive data (payment provider, email, analytics) and what leaves the system.
- What is public, what requires a session, what requires an elevated role.

### Step 13 — Derive integrations

List only integrations the workflow requires. Every integration adds a failure mode and a data-processing agreement obligation. Typical: payment gateway, transactional email, object storage, search, maps, calendar, analytics, ERP, shipping rates, tax engine, support chat.

### Step 14 — Derive design direction, animation style, responsive requirements

Apply `references/design-system-playbook.md` with the inputs below.

| Input | Where it comes from |
|---|---|
| Design register | Archetype + audience (Part B) |
| Type scale, spacing rhythm | Design system playbook defaults, adjusted for density |
| Color strategy | Trust + category convention (see Part B note) |
| Motion personality | Audience speed tolerance + archetype table |
| Responsive rules | Audience device split + workflow complexity |

**Animation style by archetype**

| Archetype | Motion personality |
|---|---|
| Ecommerce & retail, Fashion, Shoes | Fast, subtle (150–250 ms), opacity + 8 px translate; no bounce on primary CTAs |
| Food & beverage, Restaurant | Warm, eased (200–350 ms), soft scale on imagery, staggered text reveal |
| SaaS, AI apps | Crisp, functional (120–200 ms), no decorative motion; skeleton loaders |
| Portfolio, Creative agencies | Expressive (300–600 ms), scroll-linked, clip-path reveals |
| Corporate | Restrained (150–250 ms), fade/rise only |
| Education, Communities | Friendly, bouncy-light (200–300 ms) |
| Financial dashboards | Minimal (100–180 ms), numeric transitions, no layout shift |

**Responsive rules by archetype**

| Archetype | Mobile rule |
|---|---|
| Storefront / marketplace | Filters in a bottom sheet; sticky add-to-cart bar on PDP; checkout is single-column, card fields stack, no horizontal scroll |
| SaaS / dashboards | Tables → cards or horizontal scroll with pinned first column; nav becomes a drawer |
| Booking | Calendar and time slots become a vertical list; sticky confirm bar |
| Portfolio / editorial | Full-bleed media, single column, 16–18 px base |
| Restaurant | Tap-to-call sticky bar, menu search with in-page filtering |

### Step 15 — Lock the build plan

Write the plan into `notes/build-plan.md` (or your scratchpad) with all 15 outputs. Then open the blueprint(s). Do not begin coding before the plan is written; a plan written after coding is a rationalization.

---

## Worked Reasoning — Example 1

**Sentence:** "Build a premium shoe-selling website."

| Field | Derivation |
|---|---|
| Actor | Consumer shopper, mobile-heavy, high consideration |
| Verb | Buy |
| Object | Footwear |
| Modifier | Premium → luxury register, price-insensitive, image-led, brand story matters |
| Industry | Archetype 3 (Shoes & footwear), with Archetype 1 (Ecommerce & retail) as the transaction layer |
| Category | Storefront |
| Objective | Visitor discovers a model, selects a size, and completes a paid checkout |
| Audience | 25–45, quality-focused, buys 1–2 pairs/year, researches fit and materials before buying |
| User actions | Discover → browse collection → view PDP → pick size/color → add to cart → checkout → track order |
| Public pages | Home, collections, category, PDP, search, about/brand story, journal, size guide, shipping, returns, contact, FAQ |
| Private pages | Cart, checkout, order confirmation, order history, wishlist, addresses, profile |
| Admin | Dashboard, products (incl. size-level stock), categories, orders, customers, inventory, marketing/coupons, CMS, reviews, staff, settings, audit log |
| Workflows | Variant→size stock, cart→checkout→order, payment capture, fulfillment→shipped→delivered, return/exchange window |
| Entities | products → colorways → variants(sizes) → inventory_levels, carts → cart_items, orders → order_items, addresses, reviews, coupons, refunds |
| Security | RLS on every customer-owned table; Stripe webhook signature verification; staff RBAC; no card data stored |
| Integrations | Payment gateway, transactional email, shipping rates, tax, storage for media |
| Design direction | Editorial luxury: near-monochrome base, one accent, high-contrast serif display + neutral sans body, 1440-first grid |
| Animation | Fast and restrained; swatch fades; sticky PDP bar slides up |
| Responsive | Mobile-first PDP with sticky size/add-to-cart bar; size grid 4-up |

**Verdict:** Use `references/footwear-ecommerce-blueprint.md` (which extends `references/ecommerce-blueprint.md`) plus `references/admin-dashboard-blueprint.md`. Do **not** add a marketplace, chat, or blog CMS beyond a journal.

---

## Worked Reasoning — Example 2

**Sentence:** "Build a modern AI SaaS platform."

| Field | Derivation |
|---|---|
| Actor | Technical operator (developer / data team), logged in |
| Verb | Use and pay |
| Object | AI platform (inference, agents, workflows) |
| Modifier | Modern → clean, dark-capable, fast perceived performance, keyboard-first |
| Industry | Archetype 7 (AI web applications) with Archetype 6 (SaaS platforms) |
| Category | SaaS application (subscription commerce) |
| Objective | New team signs up, runs a real workload, and upgrades to a paid plan |
| Audience | Engineers; low tolerance for marketing fluff; wants to see latency, cost, and model choice |
| User actions | Sign up → create project → configure API key → run a job → inspect result → view usage/billing → upgrade |
| Public pages | Home, pricing, docs, changelog, blog, security/trust, contact, legal |
| Private pages | App console: projects, playground, runs history, usage & billing, API keys, team settings, notifications |
| Admin | Dashboard, tenants/organizations, plans & subscriptions, usage metering, API keys, models registry, feature flags, staff, settings, audit log |
| Workflows | org → project → api key → run → result → usage record → invoice; trial → active → past_due → cancelled |
| Entities | organizations, memberships, projects, api_keys, runs, run_events, usage_records, plans, subscriptions, invoices, models, feature_flags |
| Security | Keys hashed at rest and shown once; org-scoped RLS on every row; no prompt logging by default; rate limits per key; webhook signature verification |
| Integrations | Model providers, payment gateway, email, object storage, observability, metering |
| Design direction | Neutral slate base + single accent, dark mode default, 8 px grid, dense data surfaces, monospace for keys/IDs |
| Animation | Minimal; streaming text cursor; optimistic updates; skeletons |
| Responsive | Desktop-first console; on mobile, runs list becomes a card stack and the playground switches to a vertical layout |

**Verdict:** Do **not** build a product catalog, cart, size options, shipping, or coupons. The commerce that applies is **subscription billing**, handled via `references/payment-integration.md`. Keep a separate marketing site surface and a separate authenticated app surface.

---

## Worked Reasoning — Example 3

**Sentence:** "Build a premium restaurant website."

| Field | Derivation |
|---|---|
| Actor | Local diner / guest, often on mobile, often at a decision moment |
| Verb | Reserve / order |
| Object | Dining experience (menu, tables, private events) |
| Modifier | Premium → ambience photography, restrained typography, tasting-menu framing |
| Industry | Archetype 5 (Restaurant & hospitality) with a slice of Archetype 13 (Online booking) |
| Category | Booking surface (+ optional online ordering) |
| Objective | Guest reads the menu, books a table for a specific date/time/party size, or orders pickup |
| Audience | 28–55, occasion-driven (anniversary, business dinner), mobile-first, checks Instagram-style imagery first |
| User actions | Browse menu → check ambience/hours → select date/time/party size → reserve → receive confirmation → (optionally) pre-order or gift |
| Public pages | Home, menu, reservations, private events, gallery, about/chef, hours & location, contact, FAQ, gift cards |
| Private pages | Guest dashboard: my reservations, cancel/amend, preferences, saved gift cards |
| Admin | Dashboard, menu & modifiers, reservations & floor/table plan, orders (if ordering), events, gallery/CMS, staff & shifts, settings, audit log |
| Workflows | table capacity per slot → reservation (pending → confirmed → seated → completed → cancelled/no-show) |
| Entities | menu_items, menu_sections, modifiers, ingredient_allergens, tables, areas, reservations, reservation_slots, events, gift_cards, hours, staff_shifts |
| Security | Reservation data is personal → RLS, minimal collection, confirmed-booking link signed and expiring; allergy data treated as sensitive |
| Integrations | Reservation booking (or internal), email/SMS, maps, online ordering + payment (optional) |
| Design direction | Dark, warm, editorial; deep charcoal base, one warm accent, large imagery, generous leading, restrained motion |
| Animation | Warm eases; slow image cross-fades; staggered menu section reveal |
| Responsive | Mobile-first; sticky "Reserve" CTA; horizontally scrollable gallery; menu with jump-to-section nav |

**Verdict:** Do **not** build a cart with size/shipping logic unless the user explicitly asks for online ordering. If they do, add a *pickup-only* checkout that reuses `references/payment-integration.md` but skips addresses/shipping-method selection.

---

## Part B — Routing Table

### B1. Commerce vs. non-commerce

| # | Archetype | Commerce | Payment model |
|---|---|---|---|
| 1 | Ecommerce & retail | Yes | One-time checkout |
| 2 | Fashion & apparel | Yes | One-time checkout |
| 3 | Shoes & footwear | Yes | One-time checkout |
| 4 | Food & beverage | Yes | One-time checkout, local delivery/shipping |
| 5 | Restaurant & hospitality | Conditional | Deposit / prepaid tasting menu; reservation may be free |
| 6 | SaaS platforms | Conditional | Recurring subscription only; no cart |
| 7 | AI web applications | Conditional | Recurring subscription / credit packs; no cart |
| 8 | Marketplaces | Yes | Checkout collects payment; sellers are paid later |
| 9 | Portfolios | **No** | None |
| 10 | Creative agencies | **No** | None (a contact form / booking request, not a checkout) |
| 11 | Corporate websites | **No** | None |
| 12 | Education & LMS | Conditional | Course purchase or subscription; no physical cart |
| 13 | Online booking | Yes (deposit) | Service fee or deposit at booking |
| 14 | Real estate | No (no cart) | Application/booking fee optional |
| 15 | Healthcare & wellness | Conditional | Appointment booking; paid consultations optional |
| 16 | Financial dashboards | No (no cart) | Subscription for the dashboard product itself |
| 17 | Communities | No | Optional paid membership |
| 18 | Blogs & media | No (unless paid content) | Optional paid subscription |
| 19 | Events | Yes | Ticket purchase = checkout with tickets as variants |
| 20 | Service businesses | Conditional | Quote → invoice → payment; deposit optional |

**Hard rules**

- **Cross-industry archetypes never get a cart.** Portfolios, corporate websites, and blogs ship with zero cart, zero checkout, zero SKU. Adding a "Shop" CTA to a portfolio is a defect.
- A SaaS platform gets a **pricing page and a subscription checkout** — a different flow from a product cart. Do not build variant pickers, quantity steppers, or shipping addresses.
- A booking site gets **availability + reservation + optional deposit**. Do not build product variants.
- An events site gets a **ticket checkout** where the "variant" is ticket tier × date, and quantity maps to seat count.

### B2. Design register mapping

**The identity rule: the visual register must be legible to the audience as belonging to that business.** A luxury shoe store must not look like a grocery store (no neon, no clutter, no giant "SALE!" ribbons); a SaaS platform must not look like a storefront (no giant hero product shots, no "Add to Cart" stickers). If the audience would be confused about whether you sell products or provide a service, the design is wrong.

| Archetype | Register | Signature devices | Anti-patterns to avoid |
|---|---|---|---|
| Ecommerce & retail | Clean, product-first, trustworthy | Product grid with crisp photography, visible pricing and stock state | Cluttered banners, rainbow palettes |
| Fashion & apparel | Editorial, high-contrast | Full-bleed lookbook hero, large type, generous whitespace | Bento-grid clutter, neon gradients |
| Shoes & footwear | Luxury-technical | Split PDP (media / buy panel), material close-ups, size grid | Flat single-column PDP, tiny swatches |
| Food & beverage | Warm, appetite-forward | Macro food photography, ingredient chips, sticky cart | Cold blue UI, stock-photo grid of unrelated dishes |
| Restaurant & hospitality | Dark, atmospheric, intimate | Chef/ambience imagery, tasting-menu typography, hours block | Bright SaaS-style cards, aggressive urgency banners |
| SaaS platforms | Precise, functional, neutral | Product UI screenshots, dense feature grids, code snippets | Stock-photo hero, ornate illustration |
| AI web applications | Futuristic-but-quiet | Streaming states, model badges, subtle gradients, dark-first | Neon cyberpunk, animated particle backgrounds |
| Marketplaces | Trust-forward | Seller identity, ratings, verification badges, clear totals | Unverified listings, opaque fees |
| Portfolios | Expressive, personal | Oversized type, project case studies, motion | Template-grid sameness, stock imagery |
| Creative agencies | Confident, typographic | Oversized type, marquee, reel, award marks | Generic three-column service icons |
| Corporate websites | Institutional, restrained | Proof points, leadership, filings, clear IA | Loud gradients, vague mission copy |
| Education & LMS | Friendly, encouraging | Progress, outcomes, curriculum paths, cohort dates | Wall of text, paywall-first |
| Online booking | Utility-forward, calm | Availability picker, clear time slots, policies | Carousels before the picker |
| Real estate | Image-rich, filter-first | Map + list, filters visible, large galleries | Unsearchable card walls |
| Healthcare & wellness | Calm, safe, legible | Credentials, hours, plain-language services, privacy notice | Dark urgency patterns, vague claims |
| Financial dashboards | Dense, precise | Number-first layout, tables, deltas, exports | Decorative illustration, low contrast |
| Communities | Warm, human | Member presence, threads, moderation cues | Empty-state neglect, corporate tone |
| Blogs & media | Editorial, fast | Article index with time, author, reading time | Popups before content |
| Events | Energetic, deadline-aware | Countdown, ticket tiers, venue map | Hidden date and tier clarity |
| Service businesses | Trust, local | Service areas, pricing, quote flow, credentials | Vague "contact us" only |

### B3. Choosing one or a combination

| Request signal | Route to | Notes |
|---|---|---|
| "selling", "store", "shop", "products", "checkout" | 1 + the object archetype | Always 1 for transaction |
| "shoes", "footwear", "sneakers", "boots" | 3 + 1 | 3 extends 1 |
| "clothes", "apparel", "fashion", "collection" | 2 + 1 | Variants are size × color |
| "restaurant", "diner", "bistro", "cafe", "menu" | 5 (+13 for reservations) | Add 13 if "book/table" appears |
| "SaaS", "platform", "dashboard for teams", "B2B tool" | 6 | Subscription commerce only |
| "AI", "assistant", "chatbot", "generator", "model" | 7 (+6 if it is a paid product) | 7 embeds 6 patterns for auth/billing |
| "marketplace", "multi-vendor", "sellers" | 8 | Includes 1 mechanics + seller admin |
| "portfolio", "my work", "designer" | 9 | Never add cart |
| "agency", "studio", "creative" | 10 | Never add cart |
| "company", "corporate", "about us page", "startup site" | 11 | Never add cart |
| "courses", "LMS", "learn", "training", "academy" | 12 (+1 for course sales) | Entitlement model, not SKU model |
| "booking", "reservation", "appointment", "rent a car", "salon" | 13 | Availability is the core entity |
| "real estate", "property", "listings", "rentals" | 14 | No cart; application flow |
| "clinic", "health", "wellness", "dentist", "telemedicine" | 15 (+13 for appointments) | Sensitive data rules |
| "finance", "trading", "portfolio tracker", "crypto dashboard" | 16 | No cart; read-heavy |
| "community", "forum", "members" | 17 | No cart |
| "blog", "magazine", "newsletter", "publication" | 18 | No cart |
| "event", "conference", "tickets", "webinar" | 19 | Ticket checkout |
| "agency", "consulting", "law firm", "plumber", "salon", "repair" | 20 (+13 if bookings) | Quote → invoice → payment |

### B4. Multi-archetype composition rules

| Combination | Rule |
|---|---|
| Object archetype + 1 | The object archetype governs variant design, sizing, media, and merchandising; archetype 1 governs cart, checkout, orders, refunds. Never merge their data models — compose the object archetype's `variants` into archetype 1's cart. |
| Marketing site + application surface | Two shells, one repo. Marketing pages are public and indexable; app pages sit behind auth and are `noindex`. Do not put app chrome on marketing pages. |
| 1 + 8 | The marketplace owns sellers, listings, commissions, disputes; the store owns the buyer's cart and checkout. An order may contain items from several sellers → split into child orders per seller, each with its own fulfillment state. |
| 6 + 7 | AI apps inherit SaaS tenancy, billing, and admin; they add runs, streaming, provider keys, and metering. |
| 12 + 1 | Course purchases use the SKU/variant model with `license` entitlements instead of physical fulfillment; shipping is replaced by email delivery. |

---

## Part C — The 20 Archetype Blueprints

Each entry below has the same nine labeled fields. Read the entry, then open the deep blueprint for the transaction layer (`references/ecommerce-blueprint.md`) and the admin layer (`references/admin-dashboard-blueprint.md`) when the archetype is commerce-bearing.

---

### 1. Ecommerce & retail

- **Design direction:** Product-first, clean grid, high image fidelity, price and availability always visible without a hover. Neutral base (white/light grey) + one brand accent, 8 pt spacing rhythm, generous whitespace between cards, strong product photography on a consistent background. Not ornamental — trust comes from clarity and consistency.
- **Public-facing pages:** Home (featured, new, best sellers), shop/catalog, category, subcategory, product detail, search results, cart, checkout, order confirmation, order tracking, about, contact, FAQ, shipping policy, returns & refunds policy, privacy policy, terms & conditions, blog/journal.
- **Key user interactions:** Faceted filtering and sorting; product search with suggestions; quick view; add to cart with variant selection; quantity edit in a cart drawer; coupon apply; wishlist toggle; reviews with rating distribution; checkout with address and shipping method; order status lookup.
- **Backend requirements:** Server Actions for cart mutation and coupon validation; Route Handlers for webhooks (payment, shipping), sitemap, robots, product feed; scheduled jobs for stock alerts and abandoned-cart messages; search index (or Postgres full-text for a small catalog); email service for order confirmations.
- **Database models:** products, product_options, variants, variant_images, categories, collections, inventory_levels, carts, cart_items, orders, order_items, order_events, addresses, coupons, reviews, wishlist_items, refunds, media.
- **Admin functionality:** Dashboard overview, product & variant management with bulk price/stock edit, category and collection management, order management with fulfillment, customer management, inventory with low-stock alerts, coupons and campaigns, CMS for pages and blog, review moderation, staff & roles, settings, audit log.
- **Permissions / roles:** `customer` (own data only), `customer_support` (read + annotate orders), `order_manager` (fulfillment + refunds), `product_manager` (catalog + inventory), `content_editor` (CMS + reviews), `marketing_manager` (coupons + campaigns), `admin` (all except owner-only settings), `owner` (billing, roles, destructive actions). Enforce in `references/authentication-and-rbac.md`.
- **Security notes:** Server-side price recomputation on every cart mutation; RLS so a customer can read only their own cart/orders/addresses; payment webhooks verified by signature and made idempotent; order totals derived from variant rows, never from client payloads; rate-limit coupon brute force and account enumeration on login/reset; admin routes guarded by role checks at the server boundary, not only in the client; store only payment-provider tokens, never card data.
- **Testing focus:** Cart totals recompute on the server; coupon stacking and expiry; add-to-cart race with concurrent stock; checkout idempotency (double submit creates one order); webhook replay is safe; RLS isolation between two test customers; unauthorized admin route returns 404/403; a11y of filter controls and the cart drawer focus trap.

---

### 2. Fashion & apparel

- **Design direction:** Editorial, high-contrast, full-bleed lookbook hero with generous negative space, large display type (or tight uppercase grotesk), muted palette with one accent. Grid must let clothing read clearly: consistent aspect ratio, model + flat-lay images, zoom on hover on desktop. Rich motion on scroll for editorial pages; restrained in the buy path.
- **Public-facing pages:** Home, collections (season/editorial), shop, category, subcategory, product detail, search results, size guide, fabric & care pages, lookbook/journal, about, stockists, contact, shipping, returns, privacy, terms.
- **Key user interactions:** Color + size selection, size chart modal, fit and fabric information disclosure, wishlist, outfit/lookbook grouping, "complete the look" recommendations, restock notification per size, size-specific reviews.
- **Backend requirements:** Variant matrix generation (color × size) with a stable SKU scheme; size-chart data model with unit conversion; media set per colorway (model shot + flat-lay + detail); fit profile per model; restock notification queue.
- **Database models:** products, colorways, sizes, variants, variant_images, size_charts, size_chart_rows, garment_measurements, fits, collections, lookbooks, lookbook_items, inventory_levels, plus the commerce core.
- **Admin functionality:** Collection/lookbook merchandising with drag ordering, size-chart editor, garment measurement overrides per product, bulk variant matrix generator, fit notes, low-stock by size, core ecommerce admin.
- **Permissions / roles:** `product_manager` owns colorway and size-matrix editing; `content_editor` owns lookbooks and editorial pages; `marketing_manager` owns collections and campaign landing pages; `admin` and `owner` as in archetype 1.
- **Security notes:** User-entered review body sanitized and length-limited; size-guide content must not be user-editable; variant availability enforced server-side on add-to-cart; lookbook ordering is admin-only; image uploads validated by MIME sniffing, size cap, and re-encoding before storage.
- **Testing focus:** Color × size matrix generation for 3 colors × 6 sizes including out-of-stock combinations; add-to-cart without a size is rejected server-side; size-guide unit switching (cm ↔ in); wishlist toggling is idempotent; lookbook item removal orphans nothing.

---

### 3. Shoes & footwear

- **Design direction:** Luxury-technical split PDP: 60% media (360° turn, outsole, on-foot, detail) and 40% buy panel (model name, price, colorway, size grid, sticky CTA). Monochrome or warm-neutral base, high-contrast display type, material close-ups as texture. Dense-but-calm buy panel; editorial landing for new models and brand stories.
- **Public-facing pages:** Home, shop, new arrivals, best sellers, category (sneakers, formal, boots, sandals, sports), subcategory, product detail, search results, size guide & conversion chart, brand story, lookbook, journal, care guide, about, contact, FAQ, shipping, returns & exchanges, privacy, terms.
- **Key user interactions:** Colorway swatch selection, size grid with live per-size availability, EU/UK/US/cm display toggle, fit guidance per model, add-to-cart only after size selection, "notify me" on unavailable sizes, restock notification, wishlist, size-specific reviews.
- **Backend requirements:** Size-conversion lookup service; per-size inventory rows with atomic decrement at checkout; size-level price overrides (rare but supported); out-of-stock and low-stock thresholds per size; restock notification queue; returns/exchange window rules per model.
- **Database models:** products, shoe_types, colorways, sizes, variants, shoe_sizes (conversion rows), size_stock, materials, gender_collections, variant_images, fits, size_charts, restock_notifications, plus the commerce core.
- **Admin functionality:** Size-level stock grid, colorway and size matrix editor, size-conversion table maintenance, restock notification list, fit note editor, markdown care guide per model, core ecommerce admin.
- **Permissions / roles:** `product_manager` owns the size matrix and stock; `content_editor` owns brand stories and care guides; `customer_support` may trigger a size exchange; `admin`/`owner` as in archetype 1.
- **Security notes:** Size must be validated server-side against the product's own size list; never trust a submitted variant id belonging to another product; stock decrement inside a transaction with a row lock; notification emails must not leak stock counts to other customers.
- **Testing focus:** See `references/footwear-ecommerce-blueprint.md` for the full footwear test list (size/stock races, add-to-cart without size, stale variant price, conversion-table correctness).

---

### 4. Food & beverage

- **Design direction:** Warm and appetite-forward: cream/terracotta/olive base, macro photography of real product, ingredient chips, generous type, sticker badges for "new" or "limited" without shouting. Bundle and subscription affordances visible. Shelf labels carry weight, unit, and allergen.
- **Public-facing pages:** Home, shop by category, product detail (ingredients, allergens, nutrition, expiry), bundles, subscriptions, recipes, our sourcing, about the farm/producer, contact, FAQ, shipping & cold-chain policy, returns, privacy, terms.
- **Key user interactions:** Add bundle to cart, subscription frequency selector with a "skip/pause" rule, allergen filtering, dietary filters (vegan, gluten-free, nut-free), repeat-order from order history, delivery-window selection.
- **Backend requirements:** Recurring order scheduler for subscriptions with skip/cancel/reschedule; cold-chain shipping rate lookup; allergen and nutrition data model; freshness/expiry tracking with lot numbers; recipe content CMS.
- **Database models:** products, variants (weight/net quantity, grind, pack size), ingredients, allergens, nutrition_facts, dietary_tags, lots (batch + expiry), subscriptions, subscription_events, recipes, recipe_ingredients, plus the commerce core.
- **Admin functionality:** Lot and expiry management, subscription lifecycle management, allergen data editor, recipe CMS, subscription churn report, core ecommerce admin.
- **Permissions / roles:** `product_manager` owns ingredient and allergen accuracy; `order_manager` owns lot assignment at fulfillment; `content_editor` owns recipes; `admin`/`owner` as in archetype 1.
- **Security notes:** Allergen data is safety-critical — publish it from a controlled field set, not free text, and never let a customer edit it; subscriptions require explicit consent with a recorded confirmation; health claims in copy must be reviewed; emails must unsubscribe in one click.
- **Testing focus:** Subscription skip/pause/cancel on scheduled dates; allergen filter excludes products containing a selected allergen including shared-line items; expiry-driven sell-through logic; bundle price recomputation server-side.

---

### 5. Restaurant & hospitality

- **Design direction:** Dark and atmospheric: charcoal or deep-plum base, warm amber accent, high-contrast food photography, tasting-menu typography, quiet ornament. Menu reads like a printed list with generous leading. Reserve CTA present on every page.
- **Public-facing pages:** Home, menu (with sections, allergens, prices), chef and sourcing, reservations, private events and tasting menus, gallery, gift cards, hours & location, accessibility and parking info, reviews, contact, FAQ, privacy, terms.
- **Key user interactions:** Pick date → party size → time slot → details → confirm; add dish to a pickup order; join the waitlist; book a private event; buy a gift card with a recipient name and scheduled delivery.
- **Backend requirements:** Availability engine (capacity per slot by table/area), double-booking prevention inside a transaction, waitlist promotion, gift-card issuance with codes and balances, deposit handling, kitchen-facing order tickets, staff shift and floor plan data.
- **Database models:** menu_sections, menu_items, modifiers, ingredient_allergens, areas, tables, table_blocks, reservations, reservation_status_history, waitlist_entries, events, event_packages, gift_cards, gift_card_redemptions, hours, staff_shifts, orders (picking), plus the commerce core when ordering is enabled.
- **Admin functionality:** Menu and modifier management with availability toggles, reservation calendar with drag-to-reschedule and no-show marking, floor/table plan editor, event inquiry pipeline, gift-card ledger, shift roster, core commerce admin.
- **Permissions / roles:** `host` (reservations only), `chef`/`kitchen` (menu + tickets, no customer financials), `manager` (all operations), `content_editor` (gallery, events pages), `owner` (settings and roles).
- **Security notes:** Reservation and guest PII must be RLS-protected and retained minimally; confirmation links signed and expiring, never enumerable IDs; allergy notes flagged as sensitive and excluded from non-essential exports; deposit captured only after explicit guest consent; no card data stored.
- **Testing focus:** Double-booking a slot under concurrent requests; slot capacity with party size exceeding table limits; waitlist promotion ordering; gift-card partial redemption arithmetic; deposit refund on cancellation within the policy window.

---

### 6. SaaS platforms

- **Design direction:** Precise and neutral: slate/ink base, one saturated accent, dark mode supported, 8 px grid, real product screenshots in the hero, dense but legible feature matrices, code and schema snippets where relevant. Buttons and inputs look identical to the app the visitor will use. Avoid marketing ornament.
- **Public-facing pages:** Home, product/features, pricing (with a compare table), security & compliance, integrations, changelog, docs teaser, blog, about, contact, status page, legal (privacy, terms, DPA, SLA).
- **Key user interactions:** Start trial, create organization and seat members, invite teammates, generate and rotate API keys, configure environment variables, upgrade or downgrade plan, request a demo, read docs, export data.
- **Backend requirements:** Organization/tenant model with membership roles, metering and usage aggregation, scheduled plan enforcement, key issuance and revocation, audit trail, feature flagging, webhooks with signature verification, job queue for async work, billing sync with the payment provider.
- **Database models:** organizations, memberships, invitations, projects, api_keys (hashed), environments, feature_flags, usage_records, plans, subscriptions, invoices, documents, audit_logs, notifications.
- **Admin functionality:** Tenant management, plan and pricing management, subscription and dunning overview, usage and cost reporting, API key incident review, feature-flag control, abuse reports, staff roles, settings, audit log.
- **Permissions / roles:** `owner` (billing + destructive), `admin` (org settings, members), `developer` (projects, keys, deploys), `billing` (invoices), `viewer` (read-only), `support` (impersonate-read with audit, no key exposure). Enforced server-side per request.
- **Security notes:** API keys hashed and shown once; secret values never logged or returned again; org-scoped RLS on every tenant row; rate limits per key and per IP; session rotation on privilege change; signed webhooks; strict CSP; dependency and secret scanning in CI; support impersonation is read-only and audited.
- **Testing focus:** Cross-tenant data isolation (user in org A cannot read org B rows); key rotation invalidates the old key; plan limit enforcement blocks overage at the boundary; metering aggregation is idempotent; webhook replay safety; seat-count change adjusts subscription quantity.

---

### 7. AI web applications

- **Design direction:** Dark-first, quiet futuristic: near-black surfaces, one luminous accent, subtle gradients and grid textures, generous negative space, monospace for model/prompt/ID strings. Motion communicates state (streaming cursor, progress, tool steps) rather than decorating. Never cartoon AI imagery.
- **Public-facing pages:** Home (a live product demo, not a slogan), capabilities/model pages, pricing (credits + subscription), docs, safety & data-use policy, changelog, blog, about, contact, legal.
- **Key user interactions:** Run a prompt or upload a file, watch streamed output, cancel a run, inspect tool calls and citations, edit and re-run, save a prompt, manage API keys and credits, compare models, share a run.
- **Backend requirements:** Streaming responses (SSE or chunked), run persistence with steps and tool events, file upload to object storage with signed URLs, provider abstraction with per-model routing, token/cost metering, rate limiting and quotas, background job queue, safety filters, audit of inputs/outputs subject to policy.
- **Database models:** projects, conversations, messages, runs, run_steps, tool_calls, attachments, models, model_pricing, usage_records, credits, api_keys, prompts, evaluations, safety_flags.
- **Admin functionality:** Run and error explorer, token/cost dashboard, model registry and price table, quota and rate-limit rules, feature flags, safety review queue, abuse reports, staff roles, settings, audit log.
- **Permissions / roles:** `user` (own projects and runs), `workspace_admin` (members and limits), `billing` (credits and invoices), `support` (read-only run inspection, redacted prompts), `owner` (models, pricing, safety config).
- **Security notes:** Prompt and file content are untrusted input — never render raw model output as HTML without sanitization; SSRF-safe fetching for any user-supplied URL; uploads scanned and size-capped; provider keys only in server env; per-tenant quotas enforced server-side; sensitive run content excluded from logs by default; data-retention setting exposed and honored.
- **Testing focus:** Streaming interruption mid-response leaves a consistent run state; cancellation stops billing; concurrent runs respect per-tenant quota; uploaded file path cannot escape its prefix; model output containing HTML/script is escaped; retry after a provider error does not double-charge usage.

---

### 8. Marketplaces

- **Design direction:** Trust-forward and dense: seller identity visible on every card, ratings and verification badges, transparent fee display, clean comparison tables. Neutral marketplace chrome that lets listings differentiate but keeps the system legible. Clear state for pending, sold, and unavailable listings.
- **Public-facing pages:** Home, category browse, search results, listing detail, seller storefront, seller registration, seller onboarding, buyer checkout, order status, dispute/help center, fees and policy pages, blog, legal.
- **Key user interactions:** Publish a listing, price and inventory it, respond to a buyer order, accept or decline an order, propose a shipping rate, message a buyer, open/respond to a dispute, payout request, review a seller.
- **Backend requirements:** Seller onboarding and verification, commission and fee ledger, split payout scheduling, order splitting by seller, dispute state machine with evidence and deadlines, listing moderation queue, notification fan-out, tax handling per jurisdiction, fraud signals and reserve holds.
- **Database models:** sellers, seller_verifications, listings, listing_variants, listing_images, offers, orders, order_items, order_splits, payments, payouts, payout_items, commissions, disputes, dispute_messages, reviews, messages, moderation_queue, categories.
- **Admin functionality:** Seller approval queue, listing moderation, dispute console with SLA tracking, payout and commission reports, fee configuration, category management, fraud and abuse review, staff roles, settings, audit log.
- **Permissions / roles:** `buyer`, `seller`, `seller_manager` (own listings and orders), `moderator`, `support`, `finance` (payouts and commissions), `admin`, `owner`. Sellers must only ever read their own listings, orders, and payouts.
- **Security notes:** Seller identity verification before payout; payout destination validated and change-verified; commission and fee math computed server-side; disputes and messages are PII — RLS-isolated per participant; dispute evidence upload sanitized; moderation overrides audited; no sensitive fields exposed to the public product API.
- **Testing focus:** Order splitting allocates each item to the correct seller; commission rounding matches the ledger; payout is blocked while a dispute is open; a seller cannot read another seller's order; listing edit during an open order does not mutate the ordered snapshot.

---

### 9. Portfolios

- **Design direction:** Expressive and personal: oversized display type, a strong type pairing, high-contrast but limited palette, motion as signature, real project imagery over stock. Deliberate grid breaks and asymmetric layouts. Typography and spacing do the work.
- **Public-facing pages:** Home (intro + selected work), Work/case studies index, individual case studies, About, Services/process, Resume (downloadable), Contact, blog if wanted. **No cart, no checkout, no pricing, no SKU.**
- **Key user interactions:** Scroll-driven reveals, project filtering by discipline, case-study navigation, contact form submission, downloadable resume, external link handoff.
- **Backend requirements:** Contact form with server-side validation, spam protection (honeypot + rate limit + captcha only if abuse appears), optional email delivery, optional CMS for case studies, static-friendly output.
- **Database models:** projects, case_studies, project_images, services, testimonials, contact_messages, site_settings. Keep it small; content can live in the repo if the user prefers.
- **Admin functionality:** Minimal — edit content via a simple CMS section, manage messages, edit site settings. No products, no orders, no inventory.
- **Permissions / roles:** `owner` only. No staff roles, no customer roles beyond visitor.
- **Security notes:** Contact form spam and rate limiting; email addresses never exposed as source data; project images hosted outside the repo; no third-party trackers that fingerprint visitors without consent; admin access protected by auth even if the public site is static.
- **Testing focus:** Contact form validation and rate limit; keyboard reachability of all navigation despite motion; `prefers-reduced-motion` disables scroll animation; images have alt text and explicit dimensions; Lighthouse performance budget respected.

---

### 10. Creative agencies

- **Design direction:** Confident and typographic: oversized display type, asymmetric hero, curated reel, restrained palette with one accent, case-study depth. Motion may be present but must not obstruct reading.
- **Public-facing pages:** Home, Work, case studies, Services, About/team, Process, Careers, Journal, Contact, enquiry form. **No cart, no checkout.**
- **Key user interactions:** Enquiry form with project budget and timeline; client login to a private project area (optional); newsletter signup; play reel; download case study PDF.
- **Backend requirements:** Enquiry form with validation and spam control, email notifications, optional client portal with project stages and file uploads, newsletter integration, basic analytics.
- **Database models:** services, case_studies, team_members, testimonials, jobs, enquiries, newsletter_subscribers, projects (if a portal is built), files.
- **Admin functionality:** Manage case studies, team, services, jobs, enquiries pipeline, newsletter list, settings. No commerce admin.
- **Permissions / roles:** `owner`, `editor`, `hiring_manager` (careers only), `account_manager` (enquiries and client portal). No customer-facing commerce roles.
- **Security notes:** Client portal files served via signed, expiring URLs; enquiries stored with consent and retention window; newsletter requires double opt-in; editorial content sanitized on render; rate-limit forms.
- **Testing focus:** Enquiry form validation and spam rejection; client portal access is scoped to the client's own project; signed file URLs expire; newsletter unsubscribe is one click; accessibility of the reel (keyboard + captions).

---

### 11. Corporate websites

- **Design direction:** Institutional and restrained: neutral palette, disciplined grid, generous leading, proof points over adjectives, real photography of people and places, clear IA. Trust markers (leadership, filings, certifications) given prominence.
- **Public-facing pages:** Home, About, Leadership, Services/Solutions, Industries, Case studies/Work, Insights, Careers, Locations, Contact, Newsroom, legal (privacy, terms, cookies, accessibility statement).
- **Key user interactions:** Navigate a deep IA, submit a contact/quote form, download brochures, subscribe to updates, view locations on a map, switch language if multilingual.
- **Backend requirements:** CMS-driven pages, form handling with validation, basic CRM or email handoff, cookie consent, translation routing when needed, analytics with consent gating.
- **Database models:** offices, team_members, services, case_studies, insights (articles), jobs, contact_messages, newsletter_subscribers, site_settings, locales.
- **Admin functionality:** Page and navigation management, article publishing with scheduled dates, job postings, office and team management, form inquiries, media library, settings. No products, orders, or inventory.
- **Permissions / roles:** `owner`, `editor`, `localization_manager`, `recruiter`, `admin`. No customer accounts beyond optional gated downloads.
- **Security notes:** Consent-gated analytics; downloadable documents scanned before publishing; form spam control; role-gated publish/unpublish; privacy statement must match actual data flows; secure headers and CSP on a corporate site are still expected.
- **Testing focus:** Navigation depth and breadcrumb correctness; form validation and spam rejection; scheduled publish timing and timezone; locale switch preserves the current page; accessibility statement reflects real conformance.

---

### 12. Education & LMS

- **Design direction:** Friendly and encouraging: bright but not childish, progress made visible, course cards with clear outcomes and durations, cohort dates prominent, student avatars for social proof. Diagrams and screenshots teach better than adjectives.
- **Public-facing pages:** Home, Courses catalog, Course detail, Instructors, Curriculum/how it works, Pricing/enroll, Blog, About, Contact, Student login, FAQ, legal.
- **Key user interactions:** Browse and filter courses, preview a lesson, enroll and pay, track progress, mark lessons complete, download resources, join a discussion, earn a certificate, request a refund within policy.
- **Backend requirements:** Enrollment and entitlement model, progress tracking, lesson/video delivery with signed access, quiz and assignment submissions, cohort scheduling, certificate issuance, drip content scheduling, forums or comments, refunds.
- **Database models:** courses, modules, lessons, lesson_resources, enrollments, lesson_progress, quizzes, questions, attempts, assignments, submissions, cohorts, cohort_members, instructors, certificates, reviews, orders (course purchase).
- **Admin functionality:** Course and curriculum builder (drag ordering), lesson publishing and scheduling, enrollment and cohort management, student progress and completion reporting, quiz/assignment review, instructor management, refund handling, coupons, settings, audit log.
- **Permissions / roles:** `instructor` (own courses and student progress), `content_editor` (CMS), `academic_admin` (catalog, grading, cohorts), `support`, `analyst`, `admin`, `owner`. Students see only their enrollments.
- **Security notes:** Paid lesson media served through signed, expiring URLs; submission uploads validated (type, size, malware scan); quiz answers not exposed in client payloads before submission; certificates verifiable by unguessable code; student PII RLS-isolated; parent/guardian data handled per applicable rules.
- **Testing focus:** Enrollment is idempotent for the same course and user; progress percentage is computed from the curriculum, not cached incorrectly; lesson access is denied without enrollment; certificate code cannot be guessed or enumerated; refund revokes access to paid content.

---

### 13. Online booking

- **Design direction:** Utility-forward and calm: the availability picker is the hero; visual noise is pushed to the edges. Clear policy block (cancellation, no-show, deposit) beside the confirm button. Confirmation screens are generous and reassuring.
- **Public-facing pages:** Home, Availability/search, Service or resource detail, Booking flow, Confirmation, "My bookings" (with a signed link), cancellation policy, locations, FAQ, contact.
- **Key user interactions:** Choose service → choose date → choose slot → add details → pay deposit → confirm → receive confirmation and add-to-calendar; amend or cancel from the confirmation link.
- **Backend requirements:** Availability computation with resource capacity and blackout dates, atomic slot reservation, hold-and-release with expiry, deposit capture and refund policy, reminders, calendar (ICS) export, waitlist for fully booked dates.
- **Database models:** services, resources, staff, availability_rules, blackout_dates, bookings, booking_slots, holds, payments, refunds, reminders, reviews, policies.
- **Admin functionality:** Booking calendar, resource and staff management, availability rules, blackout dates, policy editor, no-show and refund handling, utilization reports, settings, staff roles, audit log.
- **Permissions / roles:** `customer` (own bookings), `host`/`reception` (manage bookings and availability), `manager` (policies, refunds), `admin`, `owner`.
- **Security notes:** Booking confirmation via a signed, expiring, single-purpose token rather than a guessable id; deposit charged only after the slot is atomically held; personal details minimized and RLS-protected; no-show data used only for operations; rate-limit booking attempts to prevent slot hoarding.
- **Testing focus:** Two users racing for the last slot — exactly one wins; hold expiry releases capacity; cancellation refund matches policy by lead time; timezone/DST correctness for slot boundaries; double-submit produces one booking and one charge.

---

### 14. Real estate

- **Design direction:** Image-rich and filter-first: large photography, a persistent filter bar, map/list split on desktop and stacked on mobile. Cards state price, size, and location plainly. No lifestyle filler.
- **Public-facing pages:** Home/search, Map search, Listing detail (gallery, floor plan, features, map, contact agent), Saved searches and alerts, Agent detail, Neighbourhood guides, Contact, legal (privacy, terms, fair-housing statement, cookie notice).
- **Key user interactions:** Filter by price, beds, baths, type, features, area; sort; save a search and get alerts; view gallery and floor plan; request a viewing; submit an application; contact an agent; share a listing.
- **Backend requirements:** Listing and property CRUD, media gallery, geocoding and map search, saved searches with alert scheduling, viewing requests, application workflow with document uploads, agent CRM, lead capture, feed export (RSS/JSON) for portals.
- **Database models:** properties, property_media, property_features, addresses, agents, agencies, listings (price/availability/visibility), saved_searches, alerts, viewings, applications, application_documents, enquiries, neighbourhoods.
- **Admin functionality:** Listing management with draft/published/expired states, price and availability tracking, enquiry and viewing pipeline, agent management, saved-search alerting config, feed export, site settings, staff roles, audit log.
- **Permissions / roles:** `agent` (own listings and leads), `broker` (team listings), `marketing` (published content), `admin`, `owner`.
- **Security notes:** Application documents served via signed URLs with an explicit consent trail; applicant PII encrypted at rest and access-logged; fair-housing copy compliance; saved-search alerts rate-limited; expired listings must not remain indexable or purchasable.
- **Testing focus:** Filter combination returns correct results with SQL-generated counts matching the result set; saved-search alert fires once per new match; listing publication gates indexability; application upload rejects disallowed file types; expired listing returns 404 to the public but stays visible to staff.

---

### 15. Healthcare & wellness

- **Design direction:** Calm, safe, legible: soft neutral palette with a cool accent, high body-text contrast, uncluttered pages, credentials visible near the top, plain-language service descriptions. No urgency gimmicks, no dark "medical" clichés.
- **Public-facing pages:** Home, Services/treatments, Practitioners, Clinic info and hours, Fees and insurance, Patient information (before a visit), Booking, Telehealth, Wellness resources/blog, Privacy and data practices, Accessibility, Contact.
- **Key user interactions:** Find a practitioner, view availability, book an appointment, complete a pre-visit intake form, request telehealth, join a class, subscribe to the newsletter, request records.
- **Backend requirements:** Appointment booking with provider schedules, intake-form schema versioning, encrypted records storage with access logging, consent and e-signature capture, referral workflows, telehealth session issuance, reminders, insurance/benefit lookups.
- **Database models:** practitioners, specialties, services, clinics, availability_templates, appointments, intake_forms, intake_responses, patient_records, consents, documents, messages, wellness_classes, class_bookings, memberships.
- **Admin functionality:** Schedule and appointment management, practitioner and availability management, intake-form builder, records access queue and audit, class and membership management, referral pipeline, content management, staff roles with granular PHI permissions, audit log.
- **Permissions / roles:** `receptionist` (appointments only), `practitioner` (own patients' records), `records_officer` (records requests), `wellness_coach`, `admin` (operations, **no PHI by default**), `owner`. Break-glass access is explicit, justified, and audited.
- **Security notes:** Protected health information: encrypt at rest, TLS in transit, minimum-necessary access, short retention, audited reads, no PHI in URLs, logs, analytics, or email bodies; intake answers separated from marketing data; explicit consent before any recording or telehealth; state-specific telehealth rules respected; emergency info displayed prominently.
- **Testing focus:** A practitioner cannot read another practitioner's patient record; audit rows are written for every PHI read; break-glass access requires a reason and notifies compliance; appointment double-booking is prevented; the marketing pixel receives no PHI; consent withdrawal stops future processing.

---

### 16. Financial dashboards

- **Design direction:** Dense, precise, number-first: tabular numerals, aligned decimals, calm surfaces, one accent for positive and one for negative movement. Tables over cards for data-heavy views, filters pinned at the top, export always visible.
- **Public-facing pages:** Home, Product overview, Features, Pricing, Security, API/docs, Changelog, Blog, Contact, legal. Authenticated app surface: portfolios, positions, analytics, alerts, reports, settings.
- **Key user interactions:** Connect an external account (read-only token), add holdings, filter by instrument/period, compare views, export CSV/JSON, configure alerts, set a watchlist, switch currency, drill into a detail panel.
- **Backend requirements:** Read-only external account connection with encrypted token storage, scheduled data refresh, derived-metric computation with provenance, caching with staleness indicators, alerting engine, export generation, audit of data access.
- **Database models:** portfolios, accounts, instruments, positions, price_points, derived_metrics, watchlists, alerts, report_definitions, report_runs, exports, connections, audit_logs.
- **Admin functionality:** Dashboard with KPIs, portfolio and position management, metric definition management, alert rule configuration, report builder, data-source health monitor, export log, staff roles, settings, audit log.
- **Permissions / roles:** `viewer` (read dashboards), `analyst` (read + build reports), `trader` (write positions), `admin`, `owner`. Numeric display and rounding must be permission-consistent.
- **Security notes:** Provider tokens encrypted at rest and never returned to the client; no trading or order placement unless explicitly required and separately scoped; export files served via short-lived signed URLs; any financial advice disclaimer is displayed; rate-limit and log all exports; values are computed server-side to avoid leaking unreviewed figures.
- **Testing focus:** Rounding and currency conversion consistency across views; derived metric recomputation matches definition changes; export contents equal the filtered view exactly; refresh job is idempotent for the same timestamp; stale data is visibly flagged.

---

### 17. Communities

- **Design direction:** Warm and human: member presence, readable thread typography, light card system, one accent for interactive state. Density is justified by content, not decoration. Good empty states and helpful onboarding.
- **Public-facing pages:** Home/feed, Category/space, Thread, New thread, Profile, Members directory, Events (if any), Guidelines, Search, legal. Members-only spaces sit behind auth.
- **Key user interactions:** Register and complete a profile, create a thread, reply, react, mention, follow a member or space, report content, upload an image, search within a space, receive notifications.
- **Backend requirements:** Auth + profile, thread and reply model, mentions and notifications, moderation queue and actions (hide, warn, suspend), rate limiting, abuse report workflow, file uploads, email digests, search indexing, reputation or karma rules.
- **Database models:** users (auth), profiles, spaces, threads, posts (thread or reply), reactions, mentions, subscriptions, reports, moderation_actions, uploads, notifications, badges, sessions.
- **Admin functionality:** Dashboard with activity and moderation metrics, space management, member management, moderation queue and action log, content review, flagged-content reports, role assignment, settings, audit log.
- **Permissions / roles:** `member`, `moderator` (space-scoped), `admin`, `owner`; plus space-specific roles (e.g. `space_moderator`). Moderation actions require a reason and are audited.
- **Security notes:** User-generated content sanitized on render and stored raw-but-escaped; file uploads re-encoded and stripped of metadata; rate limits on posting, replying, and reporting; report and block flows must not reveal the reporter; personal data in profiles limited and exportable/deletable on request; moderation and ban actions auditable and reversible.
- **Testing focus:** XSS in a thread body or username is escaped everywhere it renders (title, excerpt, notification, search result); report flow hides the reporter; rate limit engages on burst posting; deletion by a user tombstones content without breaking replies; ban blocks new writes while preserving read access.

---

### 18. Blogs & media

- **Design direction:** Editorial and fast: strong typographic hierarchy, a legible measure (60–75 characters), visible author and date, restrained imagery, infinite scroll or paged index, dark-mode support. The article is the product.
- **Public-facing pages:** Home, Article index (category/tag/archive), Article, Author, Topic/Series, Newsletter signup, Search, About, Contact, legal.
- **Key user interactions:** Browse by category/tag, read with a table of contents, share, subscribe to a newsletter, react, comment (moderated), paywall for premium content, switch to dark mode.
- **Backend requirements:** CMS with drafts, revisions, scheduled publishing, cover image pipeline, full-text search with highlighting, RSS/Atom and JSON feed, sitemap, paywall/entitlement checks, comment moderation, newsletter integration, related-content computation.
- **Database models:** authors, categories, tags, articles, article_revisions, article_authors, comments, comment_reports, media, series, newsletter_subscribers, subscriptions, entitlements, reading_progress, redirects.
- **Admin functionality:** Editorial dashboard (drafts, scheduled, published, top articles), article editor with block editing, media library, author and category management, comment moderation, newsletter campaigns, SEO fields and redirect manager, settings, audit log.
- **Permissions / roles:** `author` (own drafts), `editor` (all content + publish), `moderator` (comments), `newsletter_manager`, `admin`, `owner`.
- **Security notes:** Markdown/HTML from the CMS and from comments sanitized; author accounts not exposed as login accounts by default; paywall enforced server-side, not by hiding markup; newsletter double opt-in; comment rate limits and moderation hold; article slugs redirect permanently on rename to protect links and SEO.
- **Testing focus:** Scheduled publish fires at the right time in the right timezone; paywalled body is not present in the HTML response for anonymous users; XSS in a comment and in a CMS block is escaped; RSS output matches published articles only; slug rename creates a 301.

---

### 19. Events

- **Public-facing pages:** Home, Event listing, Event detail (schedule, speakers, venue, tickets), Schedule/agenda, Speakers, Sponsors, Venue/travel, FAQ, Code of conduct, legal.
- **Key user interactions:** Find an event, view the agenda, choose a ticket tier, select a date session, buy a ticket, add to calendar, transfer a ticket, check in with a QR code, submit a CFP.
- **Backend requirements:** Ticket tier and inventory model, session and room scheduling, order and attendee model, QR check-in scanner flow, capacity and waitlist, promo codes, sponsorship tiers, email schedule, livestream/webinar link issuance.
- **Database models:** events, event_sessions, rooms, venues, ticket_types, tickets, attendees, orders, order_items, check_ins, sponsors, speakers, cfp_submissions, promo_codes, emails.
- **Admin functionality:** Event dashboard with sales and check-in metrics, session/room scheduler, ticket type and capacity management, attendee list with export, check-in console and scanner pairing, promo codes, sponsor and CFP management, email schedule, settings, staff roles, audit log.
- **Permissions / roles:** `organizer` (full event), `checkin_staff` (check-in only), `speaker_manager` (CFP and speakers), `sponsor_manager`, `admin`, `owner`. Ticket tier capacity edits are limited once sales start.
- **Security notes:** Ticket ownership verified by a signed token plus rotation on transfer; check-in tokens single-use and short-lived; attendee PII RLS-protected and export-audited; promo code brute-force limited; livestream links issued to registered attendees only and expiring; refund rules enforced server-side.
- **Testing focus:** Ticket inventory decrements correctly for multi-quantity purchases; oversell is prevented under concurrency; check-in rejects a used QR and an event-mismatched QR; transfer invalidates the original token; capacity change after sale is rejected or warns before committing.

---

### 20. Service businesses

- **Design direction:** Trust and local: service areas and pricing stated plainly, real team and job photos, credentials and guarantees, an obvious path to a quote or a call. Map and hours always accessible. Warm, competent, not luxurious-for-its-own-sake.
- **Public-facing pages:** Home, Services, Service areas, Pricing, About/team, Reviews, Gallery, Booking/quote, Contact, Blog/resources, FAQ, legal.
- **Key user interactions:** Select a service, choose a location, pick a date, request a quote, book a visit, upload photos for a quote, read reviews, call the business, subscribe to seasonal reminders.
- **Backend requirements:** Quote request workflow with reference numbers, quote → invoice → payment progression, availability and dispatch scheduling, technician/crew assignment, service area validation by postcode, review collection and moderation, SMS/email confirmations.
- **Database models:** services, service_areas, quotes, quote_items, invoices, invoice_items, payments, jobs, appointments, crews, technicians, documents (photos), reviews, testimonials, faqs, notifications.
- **Admin functionality:** Job board and dispatch calendar, quote pipeline (new → sent → accepted → scheduled → completed), invoicing, crew and roster, review moderation, service area editor, resource content, staff roles, settings, audit log.
- **Permissions / roles:** `dispatcher` (jobs and schedule), `estimator` (quotes and pricing), `technician` (assigned jobs only), `account_manager` (clients and invoices), `admin`, `owner`.
- **Security notes:** Customer addresses and photos of property are sensitive — limit access and retain briefly; quote and invoice documents served via signed URLs; payment handled via the provider with no stored card data; technician access limited to assigned jobs; SMS consent recorded; invoices immutable once paid (credit notes instead of edits).
- **Testing focus:** Quote total recomputes server-side when items or tax change; invoice PDF matches the order records; a technician sees only assigned jobs; service area rejects an out-of-area postcode; review moderation removes a flagged review from the public surface.

---

## Part D — Hybrid Requests

### D1. How to combine archetypes

| Request | Composition | What governs what |
|---|---|---|
| "SaaS marketplace for AI models" | 7 + 6 + 8 | AI patterns for the run surface; SaaS for tenancy/billing/metering; marketplace for third-party model listings, seller onboarding, and split payouts |
| "Ecommerce site for a restaurant" | 5 + 1 | Restaurant for menu/domains/reservations; ecommerce core for the pickup/delivery cart and fulfillment |
| "Online store that also has a blog and a membership" | 1 + 18 + 17-adjacent | Storefront is primary; blog is a CMS content type; membership is a subscription entitlement attached to the customer account |
| "Fashion brand with an appointment booking for fittings" | 2 + 13 | Catalog and size engine from 2; booking availability from 13; the appointment can attach a wishlist of garments |
| "Marketplace for handmade furniture with customization" | 8 + 1 + furniture parameters | Variant matrix includes material, dimensions, and custom size; custom inputs validated against a bounded option set |
| "Course platform that sells physical workbooks" | 12 + 1 + 2 | Course entitlement from 12; physical SKU with size/weight shipping from 1/2 |
| "Gym with classes and memberships" | 20 + 12 | Booking and class capacity from 12/13; membership billing from 6 patterns |

### D2. Composition rules

1. **One primary archetype owns the navigation, routing, and layout.** The primary is the one that generates the user's most frequent action.
2. **Secondary archetypes contribute one surface each.** A blog contributes content types, not a second header. A booking flow contributes a route, not a second design system.
3. **Data models compose, never merge.** Share foreign keys across tables; do not overload one table with fields from two domains (e.g. a `variants` table with both shoe sizes and subscription plans).
4. **One checkout.** If two archetypes both need payment, build one checkout that handles both order types, discriminated by `order_type`. Never two competing checkout UIs.
5. **One account.** One customer identity, one session, one account area; sections differ by what the customer actually owns.
6. **One design system.** All surfaces read `references/design-system-playbook.md`; density varies, tokens do not.
7. **One admin.** A single admin surface with modules enabled per archetype — see `references/admin-dashboard-blueprint.md`.

### D3. Hybrid example — "Build a SaaS + marketplace platform"

| Decision | Resolution |
|---|---|
| Primary archetype | 6 (SaaS) — decides layout, auth, tenancy, admin shell |
| Secondary | 8 (marketplace) — adds sellers, listings, splits, disputes |
| Commerce | Subscription commerce + per-purchase marketplace orders, **one checkout**, `order_type` discriminator |
| Shared | One `organizations` table with an optional `seller_id`; one `users` table; one RBAC model where org roles and platform roles are separate namespaces |
| Admin | One admin with: tenants, listings, orders, disputes, payouts, plans, usage, audit |
| Design | SaaS register for both marketing and app; listings rendered as dense data-dense cards |
| Excluded | Physical product features — no shipping, no size grids, no units of measure |

---

## Part E — Deciding What NOT to Build

Build less. State exclusions explicitly to the user in the delivery summary.

### E1. Never build without an explicit trigger in the request

| Feature | Build only if the request says |
|---|---|
| Cart & checkout | "sell", "shop", "store", "products", "buy", "checkout" |
| Search | Catalog with more than ~30 items, or "search" is named |
| Reviews & ratings | Social proof matters for the category, or "reviews" is named |
| Wishlist | Repeat-purchase or high-consideration category, or "wishlist" is named |
| Coupons/discounts | Price-sensitive category, campaign phase, or "discount/coupon" is named |
| Subscription/recurring | "subscription", "membership", "monthly", "SaaS" |
| Multi-language | "multilingual", "international", named locales, or a legal requirement |
| Marketplace features | "marketplace", "sellers", "vendors", "multi-seller" |
| Blog/CMS | "blog", "articles", "news", or editorial content is central to the offer |
| Membership/community | "community", "forum", "members", "members-only" |
| Live chat | "support chat", "live chat" — a contact form is the default |
| PWA/offline | "offline", "installable", "app" — a mobile web build is the default |
| Dark mode | Design register calls for it, or it is named |
| i18n currency switch | Multi-country selling or named |
| Analytics/dashboards | An internal "overview" need, or admin metrics are requested |

### E2. Never build these in any archetype

| Never build | Why |
|---|---|
| A cart on a portfolio, corporate, or blog site | No purchasable good; it breaks the register and the trust |
| A "features comparison" table you cannot source | Invented competitive claims |
| Fake testimonials, fake reviews, fake customer counts, fake statistics | Fabricated data presented as real |
| A blog admin for a site with no editorial plan | Unused surface, and it dilutes the build |
| Real-time chat infrastructure without a stated need | Cost and operational weight without a user |
| Full-text search engine for a 20-item catalog | Use Postgres full-text |
| A multi-region CDN/microservice split for a single-region launch | Complexity without benefit |
| Password reset flows beyond email + token | Keep it standard |
| Custom auth, custom payments, custom markdown renderer | Use the platform libraries; see `references/authentication-and-rbac.md` and `references/payment-integration.md` |
| A design system with more than ~2 type families and ~8 tokens per role | Consistency beats variety |
| Placeholder "coming soon" pages in the primary navigation | Ship or hide it |

### E3. Scope-cut order when time is short

Cut in this order — never cut authentication, authorization, server-side price computation, input validation, or security headers:

1. Secondary archetype surfaces (blog, membership, gallery).
2. Advanced filters and faceting beyond 3 facets.
3. Recommendation rails (new/best/related) → keep only the cheapest rule-based one.
4. Multi-language and multi-currency.
5. Wishlist and compare.
6. Animations beyond opacity/translate transitions.
7. Admin polish (charts, bulk edit, column config) → keep the tables and the audit log.
8. Third-party integrations → keep only those required by a workflow.

### E4. Declare assumptions in the delivery summary

Always state, in one short list:

- Chosen archetype(s) and why.
- Assumed business objective and audience.
- Assumed payment and shipping model.
- Excluded features and why.
- Seed/demo data scope, and that it is labeled as demo data.
- Outstanding items requiring the user's real data (logo, copy, legal text, product feed, tax rates).

---

## Appendix — Dependency and Documentation Rules (apply to every archetype)

1. **Install latest stable, then pin.** Install packages without version literals, let the package manager resolve the current stable release, then commit the resulting lockfile and pin exact resolved versions in `package.json` (for example via `overrides`/`resolutions` or an exact-version dependency field). Never copy a version number from memory, from an old tutorial, or from another document in this package.
2. **Verify APIs in official docs.** Before relying on any API — Supabase client/server usage, Next.js App Router conventions and cache directives, Tailwind CSS v4 `@theme` tokens, shadcn/ui component APIs, `motion` variants, the payment provider's API and webhooks — read the current official documentation for the version you actually installed.
3. **Framework version note.** `Next.js` App Router, `React`, `TypeScript`, `Tailwind CSS`, `shadcn/ui`, `motion`, `lucide-react`, `Supabase`, `zod`, `Vitest`, `Playwright`, `axe-core` and `Vercel` are used per the package stack. Their major versions are intentionally not written here; resolve them from the official docs and lock them at install time.
4. **SQL migrations are the source of truth.** Schema, RLS policies, and seed data live in versioned SQL migrations applied to Supabase, not in application code. Reference `references/database-design.md`.
5. **Auth and roles** are defined once and referenced everywhere: see `references/authentication-and-rbac.md`.
6. **Payment flows** follow the provider contract in `references/payment-integration.md`; webhooks are the source of truth for order state.
7. **Design tokens** live in `references/design-system-playbook.md`; no hardcoded colors or shadows in components.
8. **SEO** requirements for commerce live in `references/seo-and-content.md`.
