# Project Brief — Commonwork

**Scenario D** · "Build a modern multi-vendor marketplace." · Archetype 8 (Marketplaces)

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Multi-vendor commerce | "Marketplace" and "vendors" |
| Website category | **Two-sided marketplace** | Buyers, sellers and a platform between them |
| Primary archetype | **Marketplaces** | Direct match |
| Secondary archetype | Ecommerce (the buyer's view of the catalogue) | Buyers experience a storefront |
| Business objective | Connect buyers with independent makers; take a commission | Platform revenue is the commission |
| Primary conversion action | **Buy a listing** — and, equally, **apply to sell** | Two audiences, two designs |
| Target audience | Buyers who value provenance; makers who need a storefront | Two audiences |
| Price tier | Mid-to-premium | Handmade work is priced above mass-market |
| Region / locale | Not stated → one currency, one locale | Deferred |

## 2. Brand and positioning

**Commonwork** — a curated marketplace of independent makers.
Personality: editorial, fair, crafted, unhurried.

The premise: a marketplace without editorial curation looks like a classifieds
site. Each maker therefore gets an identity — a name, a place, a one-line
practice statement and **their own colour** — while the platform chrome stays
neutral.

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Trust-forward, dense, editorial | Archetype 8 register |
| Type direction | `Libre Baskerville` display for listing titles, `Archivo` for chrome, `IBM Plex Mono` for order references. Listing titles are the content; the chrome stays quiet. | — |
| Palette direction | Warm off-white `#faf7f2`, ink `#1b1714`, a restrained platform teal `#2f5d50` — **and a per-maker accent colour** used only for maker identity | — |
| Imagery direction | Consistent square crops with one lighting direction — **original deterministic vector artwork** here, because the image generator returns HTTP 402 | — |
| Signature device | The **maker card**: name, place, one-line practice, in the maker's colour, on every listing, every order line and every maker page | — |
| Motion personality | Calm, 200 ms; the maker strip is the only richer motion | — |

**Deliberately not:** the uniform four-up product grid with a discount badge
(the archetype's named anti-pattern), anonymous seller names, an amber
"handmade" badge used decoratively, or a single flat "Trust & Safety" page.

## 4. Key user journeys

1. Buyer: discover → filter by craft and price → open a listing → add to the
   basket → check out with **per-maker shipping** → a confirmation naming both
   makers. This is the split order.
2. One payment, allocated across the makers, with the commission snapshotted
   onto each line.
3. Seller isolation: seller A cannot read seller B's listings, orders or ledger.
4. A maker's available balance equals the sum of its ledger entries.
5. A dispute on one line of a two-maker order refunds that line only and claws
   back only that maker's payout.

## 5. Page inventory

### Public (buyer)

| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Home | Editorial home | Featured makers, selected listings | No |
| `/discover` | Discover | Browse and filter | Craft chips, maker chips, listing grid | No |
| `/listings/[slug]` | Listing | One listing | Gallery, maker card, add to basket | No |
| `/makers`, `/makers/[slug]` | Makers | The makers and their listings | Maker cards, listings | No |
| `/cart` | Basket | Grouped by maker, per-maker shipping | Maker groups, summary | No |
| `/checkout` | Checkout | One payment, many makers | Breakdown, place the order | Buyer |
| `/orders` | Orders | The buyer's orders | Lines with commission shown | Buyer |

### Seller dashboard

| Route | Page | Purpose | Auth |
|---|---|---|---|
| `/sell` | Dashboard: balance, listings, order lines | Seller |
| `/sell/listings` | The maker's own listings | Seller |
| `/sell/orders` | The maker's own order lines | Seller |
| `/sell/payouts` | Balance derived from the ledger | Seller |

### Operator admin

| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | GMV, commission revenue, maker queue | Operator |
| `/admin/sellers` | Maker verification queue | Operator |
| `/admin/disputes` | Dispute console | Operator |

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `mk_sellers` | The maker: shop, practice, place, category, accent, commission, status | Has many listings and ledger entries |
| `mk_seller_members` | The people who run a maker's shop | Belongs to a seller |
| `mk_listings` | A listing by a maker: title, craft, price, lead time, status | Belongs to a seller; has an inventory row |
| `mk_inventory` | Stock per listing | Belongs to a listing |
| `mk_carts` / `mk_cart_items` | The basket, grouped by maker | Cart to listings |
| `mk_orders` | The buyer's purchase, **spanning several makers** | Has many order items |
| `mk_order_items` | One line: the maker, the price paid, the quantity, **the commission snapshot**, the shipping | Belongs to an order and a maker |
| `mk_payments` | One payment for the order, through a labelled test adapter | Belongs to an order |
| `mk_payment_allocations` | How that one payment is split across the makers | Payment to order item |
| `mk_payout_ledger` | Immutable movements: earned, held, released, refunded, adjusted | Belongs to a maker |
| `mk_disputes` | A dispute on **one order line** | Belongs to an order item |
| `mk_buyers`, `mk_seller_members`, `mk_operator_members` | Three account types with three session tables | — |

**The commission and payout ledger is the heart of the model.** Without
`mk_payment_allocations` and `mk_payout_ledger`, the platform cannot answer
"how much does maker X have available right now?" — which is the question sellers
ask every week.

## 7. Backend architecture

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · PostgreSQL 19 with RLS.

The model is split the way the business is:

- **The seller is a user.** A maker's listings belong to a seller account, and
  the RLS policy scopes every read of listings, order lines and ledger entries
  to the signed-in maker. Buyers see all published listings; makers see only
  their own.
- **One order, many makers.** Checkout writes one order, one order item per
  listing, one payment and one allocation per line.
- **The commission is a snapshot.** It is written onto the order line at
  purchase time, so changing the rate later never rewrites history.
- **The balance is derived.** `available = earned + adjusted − refunded`, summed
  from the ledger. There is no counter to drift.
- **A dispute touches one line.** It refunds that line and claws back only that
  maker's payout; the other maker on the same order is unaffected.
- **Stock is reserved by a platform function.** The buyer cannot update
  inventory directly — `app.reserve_stock()` takes the row lock and returns a
  sentinel when there is not enough.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| PostgreSQL 19 (local, embedded) | All data | None | Implemented |
| Payment provider | The buyer's payment | Provider key | **Not available** — a labelled **test payment adapter** records `test_succeeded`, and the checkout screen says nothing was charged |
| Payout provider | Paying makers out | Provider key | **Not available** — the ledger is modelled, no payout is executed |
| Image generation | Listing photography | Paid credits | **Unavailable (HTTP 402)** — original vector artwork used instead |

## 9. Assumptions and open questions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | Sellers are individuals or small studios | No seller branding as a marketplace tier | Yes |
| 2 | Buyers pay once; the platform settles each seller | One payment, split allocation | Yes, but a large change |
| 3 | Commission is a flat percentage per seller tier | One rate with a per-seller override | Yes |
| 4 | Shipping is set by the seller | A flat rate per maker, shown as a breakdown | Yes |
| 5 | Single currency | One currency | Partly |
| 6 | No auction or bidding | Fixed price only | Yes |
| 7 | Messaging is order-scoped only | No pre-order chat | Yes |

## 10. Acceptance criteria

- [x] An order can span two makers and produces one line per maker.
- [x] The buyer's payment is allocated across the lines, and the allocations sum to the order total.
- [x] The commission snapshot survives a later change to the rate.
- [x] A maker's available balance equals the sum of its ledger entries.
- [x] A dispute on one line leaves the other maker's ledger untouched.
- [x] A maker cannot read another maker's listings, order lines or ledger entries.
- [x] Stock is reserved by a platform function, not by the buyer.
- [x] Typecheck, lint, 11 database-backed assertions and the production build all pass.
