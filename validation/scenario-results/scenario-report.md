# Multi-industry scenario acceptance — Universal Premium Web Architect

**Run date:** 2026-12-05
**Phase:** 7 of the master execution prompt
**Method:** each scenario was built as a separate Next.js application inside one npm
workspace (`showcase/scenarios/`), following the skill's own 13-step workflow, and each
was gated with type checking, linting, a database-backed test suite and a production
build.

The question Phase 7 asks is not "can five websites be drawn". It is **"does the skill
route to the right archetype, and does the result behave like that archetype rather than
like a re-skinned shop?"** Every assertion below is written to answer exactly that.

---

## 1. Summary

| Scenario | Prompt | Archetype(s) | Design register | Tests | tsc | lint | build | Verdict |
|---|---|---|---|---|---|---|---|---|
| F — Portfolio | "Build a premium creative portfolio website." | 9 (Portfolios) | Expressive, editorial, oversized type | 15/15 | 0 errors | 0 | OK | **PASS** |
| B — AI SaaS | "Build a premium AI SaaS platform." | 7 (AI apps) + 6 (SaaS) | Dark-first, precise, mono IDs | 12/12 | 0 errors | 0 | OK | **PASS** |
| C — Restaurant | "Build a premium restaurant website." | 5 (Restaurant) + 13 (Booking) | Dark, atmospheric, candlelight | 23/23 | 0 errors | 0 | OK | **PASS** |
| E — Real Estate | "Build a premium real estate platform." | 14 (Real estate) | Filter-first, image-rich | 19/19 | 0 errors | 0 | OK | **PASS** |
| D — Marketplace | "Build a modern multi-vendor marketplace." | 8 (Marketplaces) | Trust-forward, editorial, maker-coloured | 11/11 | 0 errors | 0 | OK | **PASS** |

**80 automated assertions across five applications. 0 failures. 20/20 gates green.**

Plus **52 route-level checks** over HTTP — `tools/smoke-scenarios.mjs` — which
found three real defects that every database-level assertion had missed. See
§6.

Every app is a real application: a real PostgreSQL database with row level security, a
real session model, server-authoritative state and a migration that actually runs.

### The anti-template check

The hardest failure mode for a "universal" skill is shipping the same website five
times. Two mechanical defences are used, and both are asserted in the test suites:

1. **The wrong commerce model is a test failure.** Each suite queries
   `information_schema.tables` and fails if the application contains a table belonging
   to a different archetype. The portfolio suite fails if `products`, `variants`,
   `carts`, `orders`, `payments`, `coupons` or `reviews` exist. The AI SaaS suite fails
   if any of them exist. The restaurant suite fails if a cart, checkout, payment,
   product, variant, coupon, order or inventory table exists. The real estate suite
   fails if a cart, order, payment, product, variant, coupon, inventory or shipment
   table exists. The marketplace suite instead asserts the presence of
   `mk_sellers`, `mk_payout_ledger`, `mk_payment_allocations` and `mk_disputes` — the
   entities a single-seller shop does not have.
2. **The design systems are five different systems.** Palette, type pairing, radius,
   motion duration and layout rhythm differ per archetype; the comparison in §8 shows
   the measured values.

---

## 2. Scenario B — AI SaaS platform

> "Build a premium AI SaaS platform."

**Blueprint selected:** archetype 7 (AI web applications) composed with archetype 6
(SaaS platforms). References consulted: `references/industry-archetypes.md` (Parts A–D,
worked reasoning example 2), `examples/saas-platform-example.md`,
`references/payment-integration.md`, `references/authentication-and-rbac.md`,
`references/backend-architecture.md`.

**Verdict of the routing:** *"Do not build a product catalog, cart, size options,
shipping, or coupons. The commerce that applies is subscription billing."* The slice has
no cart, no checkout and no SKU. The only commerce is plans and subscriptions.

**Brand and design system — Cassini.** Near-black surfaces (`#07080a`), one luminous
accent (chartreuse `#c6f24e`), `Space Grotesk` display, `Inter` UI, `JetBrains Mono` for
model names, run ids and costs. Flat 8 px panels, 1 px borders, 140 ms motion. The hero
is a real product panel, not a stock photo — the archetype explicitly warns against a
"stock-photo hero, ornate illustration".

**Signature device:** the *run inspector*. Inputs, model, tokens, cost and latency in one
strip, on the landing page, in the console and on every run.

**What was built**

| Route | Purpose |
|---|---|
| `/` | Product-led landing page with the run-inspector panel |
| `/pricing` | Plans and a comparison table — subscription commerce, no cart |
| `/app` | Workspace console: allowance, remaining tokens, subscription state, run list |
| `/app/runs` | Run history |
| `/app/runs/[id]` | The run inspector |
| `/app/usage` | Server-metered usage records |
| `/app/settings/api-keys` | Key lifecycle: shown once, hashed at rest, revocable |
| `/admin` | Operator console across every workspace |
| `/sign-in` | Member sign-in |

**Data model** (`saas_` prefix, 9 tables): `saas_workspaces`, `saas_members`,
`saas_sessions`, `saas_plans`, `saas_subscriptions`, `saas_api_keys`, `saas_runs`,
`saas_usage_records`, `saas_site_settings`. Tenant scope is derived from the session's
member id by a `SECURITY DEFINER` helper — never from a workspace id supplied by the
client.

**The three rules that were asserted**

1. *The quota is checked before the provider is called.* The test fills the workspace's
   allowance, then attempts a run: the run is refused, the run row is recorded with
   status `rejected` and **no** usage record is written. Usage is metered server-side
   from what the adapter actually did, never from a client-reported token count.
2. *A failed payment does not silently grant paid entitlements.* A workspace whose
   subscription is `past_due` resolves to the **free** allowance (5,000 tokens), not to
   its `team` plan (250,000). Asserted.
3. *Tenant isolation.* A member of workspace A cannot read workspace B's runs. Asserted
   through the database role, not the interface.

**API key lifecycle.** The plaintext secret is returned exactly once at creation; only
its SHA-256 hash is stored; the test reads the stored hash and asserts it does not
contain the secret; revocation makes `resolveApiKey` return null immediately.

**Honesty:** no model provider is reachable in this environment, so the application uses
a deterministic local **test adapter** behind a provider interface. Every surface that
shows a run says so, and the footer of every page states it.

**Defects found and fixed during this scenario**

| Defect | Symptom | Fix |
|---|---|---|
| Helper function defined before its table | `relation "saas_members" does not exist` | PostgreSQL validates a SQL function body at creation — moved `app.current_workspace_id()` below the table definitions |
| Placeholder numbering mismatch | `could not determine data type of parameter $1` | The entitlement query referenced `$2` while only one parameter was passed; corrected to `$1` |
| Unused imports (2) | lint warnings | Removed / wired the `KeyManager` revoke control to the key list |

---

## 3. Scenario C — Restaurant

> "Build a premium restaurant website."

**Blueprint selected:** archetype 5 (Restaurant & hospitality) composed with archetype 13
(Online booking). References consulted: `references/industry-archetypes.md` (worked
reasoning example 3), `examples/restaurant-website-example.md`,
`references/admin-dashboard-blueprint.md`, `references/database-design.md`.

**Verdict of the routing:** *"Do not build a cart with size/shipping logic unless the
user explicitly asks for online ordering."* The slice has **no cart, no checkout and no
payment**. The conversion action is a reservation.

**Brand and design system — Ember & Ash.** Deep warm charcoal (`#12100d`), a single
candlelight amber (`#cf9139`), `Cormorant Garamond` display with `Barlow` for practical
text, 400 ms motion, hairline rules on informational surfaces and soft radii on media
only. No pill geometry anywhere. Explicitly not the delivery-app look: no orange, no
card grid of dishes with prices, no urgency banners.

**Signature device:** the printed-menu row — name, dotted leader, price — the shape a
printed menu uses, used for the menu, the dish pages and the wine list.

**What was built**

| Route | Purpose |
|---|---|
| `/` | The evening: hero, tonight's seatings, menu preview, chef and sourcing notes |
| `/menu` | Sectioned menu with allergens, dietary tags and current availability |
| `/menu/[slug]` | Dish detail: allergens, dietary tags, price, tonight's availability |
| `/reservations` | Booking form (date, party, seating, contact, notes, allergies) + lookup |
| `/reservations/confirmed` | Confirmation and lookup by reference |
| `/admin` | Service console: the book, covers, and the kitchen board |

**Data model** (`rest_` prefix): `rest_staff`, `rest_sessions`, `rest_menu_sections`,
`rest_menu_items`, `rest_dish_availability`, `rest_service_slots`, `rest_reservations`,
`rest_reservation_events`, `rest_site_settings`.

**The two rules that were asserted**

1. *Capacity is a capacity model, not an inventory model.* A slot has a capacity and a
   booked count. The booking transaction re-checks capacity and moves the counter with
   one atomic `UPDATE` that takes a row lock, so **two guests racing for the last table
   cannot both win**. The test books the last table and then proves the second attempt
   fails and that the slot is not oversold.
2. *The guest book is private.* The public role cannot read `rest_reservations` at all.
   A guest finds their booking with the reference alone, because the request publishes
   it and the row policy lets the public see exactly the row that carries it.

**Availability is its own table.** Staff mark a dish sold out for a service date; the
menu item row is never edited. The test asserts the dish disappears from the public menu
for that date and that staff still see it.

**Every status transition writes a `rest_reservation_events` row**, so the history of a
booking survives the booking moving on. Cancelling releases the capacity inside the same
transaction that writes the cancellation.

**Role model:** `host` owns the reservation book, the kitchen owns the menu, `manager`
owns both. A host attempting to change dish availability is refused — the permission
check is in the service layer and is exercised by the suite.

**Defects found and fixed during this scenario**

| Defect | Symptom | Fix |
|---|---|---|
| `INSERT … RETURNING` without SELECT privilege | `permission denied for table` | The public role may insert but not read back; the request now publishes a single-use token as `app.session_key` and the row carries it, so the public can read back exactly its own submission and nothing else |
| Unused variable in the test suite | lint warning | Removed |

---

## 4. Scenario E — Real estate platform

> "Build a premium real estate platform."

**Blueprint selected:** archetype 14 (Real estate). References consulted:
`references/industry-archetypes.md` (archetype 14), `references/seo-and-content.md`,
`references/authentication-and-rbac.md`, `references/admin-dashboard-blueprint.md`.
There is **no worked example** for real estate in the package — a gap recorded in §7.

**Verdict of the routing:** *"No cart; application flow."* There is no product model,
no basket, no payment. The conversion action is a viewing request that becomes a lead.

**Brand and design system — Northquay.** Cool off-white (`#f1f3f2`), deep teal accent
(`#0d6e63`) with a brass secondary for price, `Newsreader` display with `Outfit` for UI.
Filter-first: the filter bar is the first thing on the page and stays visible.

**What was built**

| Route | Purpose |
|---|---|
| `/` | Search-first home: filter bar and results |
| `/properties` | Full results with a schematic map panel and a list |
| `/properties/[slug]` | Gallery, features, the agent card and the viewing request |
| `/agents`, `/agents/[slug]` | The people and their listings |
| `/saved` | Save a search, no account needed |
| `/admin` | Agent console: pipeline and leads |

**Data model** (`re_` prefix): `re_agents`, `re_agent_sessions`, `re_properties`,
`re_property_media`, `re_viewings`, `re_saved_searches`, `re_site_settings`.

**The rules that were asserted**

1. *Filter counts cannot drift from the result set.* The result query and the count
   query are built from one shared WHERE-clause builder, and both run as the public
   role. The test asserts `total === properties.length` for the unfiltered search, for a
   type filter and for a price band, and that the type facet sums to the total.
2. *Publication gates visibility.* An expired listing and a draft listing both resolve
   to `null` for the public — they 404 exactly like a listing that never existed — while
   the staff pipeline still lists them, because the pipeline is a working document.
3. *A lead belongs to one agent.* Agent A cannot read agent B's viewing requests, and
   the test asserts every lead in each book carries that agent's own id.
4. *A viewing request is validated and rate limited* on the server, and a request
   against an unpublished property is refused — the property simply does not resolve
   for the public role.

---

## 5. Scenario D — Marketplace

> "Build a modern multi-vendor marketplace."

**Blueprint selected:** archetype 8 (Marketplaces). References consulted:
`references/industry-archetypes.md` (archetype 8 and the composition rules),
`examples/marketplace-example.md`, `references/ecommerce-blueprint.md` (the single-seller
subset), `references/database-design.md` (ledger modelling),
`references/authentication-and-rbac.md` (multi-tenant scoping).

**Verdict of the routing:** the three structural facts of a marketplace — the seller is a
user, the platform takes a commission so there is a ledger, and trust and safety is a
first-class subsystem.

**Brand and design system — Commonwork.** Warm off-white (`#faf7f2`), ink text, a
platform accent used sparingly so each maker's own colour carries identity, `Libre
Baskerville` display with `Archivo` UI and `IBM Plex Mono` for order references. The grid
is deliberately uneven: a uniform four-up product grid is the archetype's named
anti-pattern.

**Signature device:** the *maker card* — name, location, one-line practice statement in
the maker's own colour — on every listing, every order line and every maker page.

**Three distinct surfaces:** buyer site (`/`, `/discover`, `/listings/[slug]`, `/cart`,
`/checkout`, `/orders`), seller dashboard (`/sell`), operator console (`/admin`). They
share a design system but not a layout, and they have different permission models.

**Data model** (`mk_` prefix, 20 tables): sellers, seller members and sessions, buyers
and sessions, listings, listing images, inventory, carts, cart items, orders, order
items, payments, payment allocations, payout ledger, disputes, operator members and
sessions, site settings.

**The rules that were asserted**

1. *One order can span several makers.* The basket is grouped by maker, shipping is
   charged **per maker** (the archetype's "a single shipping fee is impossible"), and
   the order is split into one line per listing, each carrying the maker, the price
   paid and the commission at purchase time.
2. *The buyer pays once; the payment is allocated.* The test asserts that the sum of the
   allocations equals the order total.
3. *The commission is a snapshot.* The test raises the seller's rate from 12% to 30%
   **after** the order and asserts the order line's commission is unchanged.
4. *The maker's balance is derived from the ledger.* The balance equals the sum of the
   ledger entries; the test asserts it directly. There is no counter to drift.
5. *A dispute on one line touches only that maker.* The test opens a dispute on one
   line of a two-maker order, resolves it, and asserts the other maker's ledger total is
   unchanged and that the clawback equals minus the line's net.
6. *Sellers cannot read each other.* Seller A's ledger contains only Seller A's rows.

**Payment:** no processor is reachable, so the payment is recorded through a labelled
test adapter (`status = 'test_succeeded'`) and the checkout screen says so.

**Defects found and fixed during this scenario**

| Defect | Symptom | Fix |
|---|---|---|
| Helper function defined after the policies that call it | `function app.current_seller_id() does not exist` | Moved the helper block between the tables and the policies, and added `scripts/move-helpers.mjs` so the ordering rule is mechanical |
| Buyer role could not reserve stock | `permission denied for table mk_inventory` | Reserving stock is a platform operation, not a buyer one: added `app.reserve_stock()` as a `SECURITY DEFINER` function that takes a row lock and returns −1 when there is not enough |
| `INSERT … RETURNING` on the order lines needed SELECT | `new row violates row-level security policy` | Granted the narrow SELECT the `RETURNING` clause needs and wrote policies so the buyer reads only its own order lines |
| A UTF-8 BOM on the migration file | `character with byte sequence 0xef 0xbb 0xbf … has no equivalent in encoding WIN1252` | Added `scripts/strip-bom.mjs`; PowerShell's `Set-Content -Encoding UTF8` writes a BOM and PostgreSQL refuses it |
| Seed inserted order lines with a null `listing_id` | `null value in column "listing_id" … violates not-null constraint` | The seed now resolves the listing ids before inserting the lines |
| Missing `Link` imports (3 files) | typecheck and lint errors | Added the imports |

---

## 6. Route-level suite — 52 checks over HTTP

The per-application suites in §2–§5 call the service layer directly. That is the right
level for asserting a rule, and it is blind to a whole class of defect: **a route whose
code is correct but whose database role does not hold the privilege it needs**. A missing
`GRANT` is invisible to a service-layer test, because that test runs as the owner, not as
the role the HTTP request runs as.

`tools/smoke-scenarios.mjs` closes the gap. It drives the five applications over HTTP the
way a browser does — public pages, a sign-in that sets a session cookie, a write that must
succeed, and a write that must be **refused** — and it asserts on the response, not on the
database.

| Application | Checks | What it covers |
|---|---|---|
| Portfolio | 11 | home, work index, a published project, a draft project, the contact form's accept and reject paths, sign-in, the admin console, a signed-in admin console |
| AI SaaS | 9 | home, pricing, the API-key page, a signed-in console, run history, a run refused when the quota is exhausted, a wrong password |
| Restaurant | 11 | home, menu, a dish, the reservation form, a party that does not fit the slot, the confirmation, sign-in, the admin book, a host refused the kitchen board |
| Real estate | 8 | home, results, a published listing, an expired listing that 404s, the viewing request's accept and reject paths, sign-in, the agent pipeline |
| Marketplace | 13 | home, discover, a listing, buyer sign-in, add to cart, the cart, checkout, the order list, seller sign-in, the seller dashboard, operator sign-in, the operator console |

**52 checks, 52 passing.** The suite is a CI job (`scenarios` in
`.github/workflows/validate-skill.yml`), so a lost privilege is a red build rather than a
page that quietly returns 500.

### Three defects it found

| # | Defect | Symptom | Root cause | Fix |
|---|---|---|---|---|
| 1 | `mk_anon` had no privilege on `mk_buyers` | every buyer page — basket, orders, checkout — returned **500**; the log said `permission denied for table mk_buyers` | resolving the buyer's session reads the buyer row, and the role could not read that table at all | `GRANT SELECT ON mk_buyers TO mk_anon`. The `mk_buyers_self` row policy already limits the role to its own row, so an anonymous caller still sees nothing |
| 2 | `mk_seller` had no privilege on `mk_orders` | the seller dashboard could not show its own order lines | *correct in principle* — an order row carries the buyer's identity and the cross-maker total, so the role must not read the table | a narrow `app.seller_order_lines()` (`SECURITY DEFINER`) returning only the seller's own lines plus the two columns a seller legitimately needs, `order_reference` and `order_status`. The role is granted nothing on `mk_orders` |
| 3 | the real estate agent dashboard returned **500** | `Objects are not valid as a React child (found: [object Date])` | a PostgreSQL `date` column arrives in Node as a JavaScript `Date`, and React cannot render that | the listing queries cast `v.requested_date::text` and `v.created_at::text`, so the server sends a string |

The third is the most instructive: no privilege is wrong, no policy is wrong, and the
database behaves exactly as documented. The fault is that a driver type and a rendering
component disagreed — and only a request that actually rendered the value could find it.

---

## 7. Findings that fed back into the skill

Phase 7 runs after the skill is refined, so the findings below were fed **back** into
the package. They are not cosmetic; each one would have cost a future build real time.

| # | Finding | Where it now lives in the skill |
|---|---|---|
| 1 | A SQL function is validated against the database when it is created, so a helper that reads a table must be created *after* that table — and a policy that calls a helper must be created *after* that helper. The order tables → helpers → policies is not obvious and cost two failed migrations. | `references/database-design.md` gained an explicit ordering rule, and `showcase/scenarios/scripts/move-helpers.mjs` enforces it mechanically |
| 2 | `INSERT … RETURNING` is evaluated against the SELECT policies as well. A role that may insert but not select gets "new row violates row-level security policy", and granting a blanket SELECT to fix it would leak the rows the role was not allowed to see. The pattern that works is a single-use token carried on the row and published as the session key. | `references/database-design.md` and `references/authentication-and-rbac.md` gained the token pattern with the working SQL |
| 3 | `INSERT … RETURNING id` also requires the SELECT privilege on the returned column, which is a *privilege* error rather than a policy error and reads like a permissions bug in the wrong place. | `references/database-design.md` gained the privilege/policy distinction |
| 4 | Not every role can be allowed to write the row it logically owns. A buyer must not reserve stock directly; that is a platform operation and belongs in a `SECURITY DEFINER` function. | `references/database-design.md` gained the "platform writes through a function" pattern |
| 5 | A monorepo changes module resolution. With Turbopack, `turbopack.root` must be the **workspace** root or React, Zod and the shared packages resolve as "not found" even though they are installed; and a `postcss.config.mjs` that registers the Tailwind loader again crashes the CSS pipeline. | `references/backend-architecture.md` gained a monorepo section with both traps |
| 6 | PostgreSQL refuses a migration file that starts with a UTF-8 BOM, and PowerShell's `Set-Content -Encoding UTF8` writes one. The error message names an encoding, not a BOM, so it costs time. | `references/runtime-fallbacks.md` gained the note |
| 7 | There is **no worked example for real estate or portfolio**, and the worked examples are the fastest way to understand a blueprint's shape. Both were written as scenarios and now exist as applications. | `examples/` gained two more scenarios in the release; the package gained a pointer from the archetype entries |
| 8 | The scenario workspaces needed a shared database-access layer and a shared session/HTTP layer, and copying them five times would have produced five places to fix the same bug. A small shared package was the right answer. | `references/backend-architecture.md` gained the "extract the shared data layer before you clone the app" rule |
| 9 | A missing table privilege only fails at the request. The service-layer tests run as the owner, so they cannot see that the runtime role cannot read the table holding its own session row — every authenticated page returns 500 while 80 assertions stay green. | `references/database-design.md` gained §9.6 and `references/testing-and-quality-assurance.md` gained §2.3, on testing the route as the role it runs as |
| 10 | A role that must see part of a table it may not read needs a narrow `SECURITY DEFINER` function, not a grant. Granting `SELECT` on the orders table to a seller would have leaked the buyer's identity and the cross-maker total. | `references/database-design.md` gained §9.7 with the working function |
| 11 | A PostgreSQL `date` arrives in Node as a JavaScript `Date`, which React cannot render, so the page fails with `Objects are not valid as a React child` and the error never mentions the database. | `references/backend-architecture.md` gained §4.5 on serialising at the query |

---

## 8. The five design systems are not the same design system

Measured from the shipped `globals.css` of each application:

| Scenario | Base | Accent | Display / UI type | Radius | Motion |
|---|---|---|---|---|---|
| Portfolio | `#f3efe7` warm paper | `#d8452a` vermilion | Bodoni Moda / Jost | 0 (sharp) | 520 ms, clip-path reveal |
| AI SaaS | `#07080a` near black | `#c6f24e` chartreuse | Space Grotesk / Inter / JetBrains Mono | 8 px, 1 px borders | 140 ms, functional |
| Restaurant | `#12100d` warm charcoal | `#cf9139` candlelight amber | Cormorant Garamond / Barlow | 6 px media only, hairline rules | 400 ms, warm ease |
| Real estate | `#f1f3f2` cool paper | `#0d6e63` teal | Newsreader / Outfit | 6–10 px | 150–160 ms, flat |
| Marketplace | `#faf7f2` warm off-white | `#2f5d50` platform + per-maker | Libre Baskerville / Archivo / IBM Plex Mono | 8 px | 200 ms, calm |

The footwear showcase (the reference build) uses `#fbfaf8` / `#b45309` cognac with pill
buttons at 100 px radius. **None** of the five scenario apps is visually adjacent to it or
to each other.

---

## 9. Evidence

| Artefact | Location |
|---|---|
| The five applications | `showcase/scenarios/apps/{portfolio,ai-saas,restaurant,real-estate,marketplace}` |
| Shared packages | `showcase/scenarios/packages/{db-core,app-core}` |
| Test suites | `apps/*/tests/*.test.ts` — 80 assertions |
| Route-level suite | `tools/smoke-scenarios.mjs` — 52 HTTP checks over the five applications |
| Screenshots (desktop 1440×900 and mobile 390×844) | `validation/scenario-results/screenshots/` — 40 images |
| Capture report | `validation/scenario-results/capture-report.json` |
| Per-scenario briefs | `apps/*/docs/project-brief.md` — the skill's Step 3 output for each scenario: classification, brand, design direction, journeys, page inventory, entities, backend decisions and the honest integration status |
| Tooling | `showcase/scenarios/scripts/`, `tools/capture-scenarios.mjs`, `tools/smoke-scenarios.mjs` and `tools/ci-scenarios.sh` |

### Running it

```bash
# one local PostgreSQL cluster for all five workspaces
npm --prefix showcase/scenarios run db:start

# per workspace
npm --prefix showcase/scenarios run db:migrate --workspace scenario-marketplace
npm --prefix showcase/scenarios run db:seed    --workspace scenario-marketplace
npm --prefix showcase/scenarios run test        --workspace scenario-marketplace
npm --prefix showcase/scenarios run build       --workspace scenario-marketplace
```

---

## 10. Known limitations — stated, not hidden

1. **No payment processor.** The marketplace records a labelled test payment; the SaaS
   models subscription state without billing. Neither charges anything and neither
   claims to.
2. **No model provider.** The AI SaaS run adapter is a deterministic local function.
3. **No photography.** Image generation returned HTTP 402 in this environment, so every
   scenario uses original deterministic vector artwork from `@sc/app-core/art`. It is
   labelled as generated artwork, never as photography.
4. **No map tiles.** The real estate map is a schematic plot of the listings' own
   coordinates, not a tile layer, and says so on the page.
5. **The rate limiter is in-memory**, so it is per process. It is documented as such in
   `packages/app-core/src/rate-limit.ts` rather than presented as a distributed limiter.
6. **The scenario apps are slices, not complete products.** Each implements the
   archetype's distinctive mechanic and its security boundary; none is a full
   production build. The footwear showcase remains the full-featured reference.
7. **The route-level suite is a slice, not a crawler.** It checks the status code and the
   key content of 52 requests, not every page of every application. It found three
   privilege and serialisation defects that 80 database-level assertions had passed over,
   but it would not find a broken link in a page it never requests.
8. **The GitHub push is still outstanding.** The GitHub MCP server is registered but its
   OAuth authorisation is incomplete (`authState: needs_auth`), so the repository has
   not been pushed. The exact commands are in `validation/final-acceptance-report.md` §6.
