# Project Brief — Ember & Ash

**Scenario C** · "Build a premium restaurant website." · Archetypes 5 (Restaurant & hospitality) + 13 (Online booking)

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Food service / hospitality | "Restaurant" |
| Website category | **Hospitality marketing site with reservations** | A restaurant exists to fill tables |
| Primary archetype | **Restaurant & hospitality** | Direct match |
| Secondary archetype | **Online booking** | "Reserve a table" |
| Business objective | Fill tables — drive reservation requests | The measurable action is a booking |
| Primary conversion action | **Reserve a table** | Not "add to cart" |
| Target audience | Urban couples and small groups, 28–55, occasion-driven, mobile-first | Premium dining |
| Price tier | Premium | The modifier |
| Region / locale | Not stated → one location, one currency | Deferred |

## 2. Brand and positioning

**Ember & Ash** — a candlelit tasting room in the old foundry district.
Personality: warm, quiet, generous, unhurried.

Positioning line: *"Fire, smoke, and whatever the season is doing."*

The premise: a restaurant sells an evening, not an object. The site exists to make
a guest want that evening and then to hold a table for them.

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Dark and atmospheric | Archetype 5 register |
| Type direction | `Cormorant Garamond` display with generous leading + `Barlow` for practical text. Menus and prose read best in a serif; times, prices and forms need a neutral. | — |
| Palette direction | Deep warm charcoal `#12100d`, one candlelight amber `#cf9139`, warm off-white ink. Low light, candlelight, linen, brass. | — |
| Imagery direction | Food and interior photography — **original deterministic vector artwork** here, because the image generator returns HTTP 402 | — |
| Signature device | The **printed-menu row**: name, dotted leader, price — the shape of a real menu | — |
| Motion personality | Warm and slow, 400 ms, staggered reveals, nothing bounces | — |

**Deliberately not:** the delivery-app look (orange accents, a card grid of dishes
with prices, urgency banners), a carousel before the menu, stock photography of
strangers eating, or a fake "50+ reviews" badge.

**Content honesty:** no awards, no invented chef quotes, no fabricated
certifications.

## 4. Key user journeys

1. Land → read the menu → open a dish (allergens visible) → request a table →
   get a reference.
2. Fill the last table and try again — the second attempt is refused cleanly and
   the remaining seatings are offered instead.
3. Book without an account — the reference alone finds the booking again.
4. A dish sells out for the evening — it disappears from the public menu and is
   still visible in the kitchen board, without the dish record being edited.
5. The host moves a booking through the statuses, and every transition is
   recorded.

## 5. Page inventory

### Public

| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Home | The evening | Hero, tonight's seatings, menu preview, chef | No |
| `/menu` | Menu | The full menu, sectioned | Sections, dotted leaders, allergens, availability | No |
| `/menu/[slug]` | Dish | One dish in full | Description, allergens, dietary tags, price | No |
| `/reservations` | Book | The conversion action | Form, seatings, party size, allergies | No |
| `/reservations/confirmed` | Confirmation | The reference and the lookup | Reference, seating, status | No |

### Admin

| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | Service console | The book, covers, and the kitchen board | Staff (owner, manager, host) |

**No cart. No checkout. No payment.** The database contains no product, variant,
cart, order, payment, coupon, inventory or shipment table, and the suite fails if
one appears.

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `rest_menu_sections` | "Starter", "Main", "Dessert", "Wine" | Has many `rest_menu_items` |
| `rest_menu_items` | A dish: name, description, price, allergens, dietary tags | Belongs to a section; has many availability rows |
| `rest_dish_availability` | Per-dish, per-date status: available, sold out, pre-order | Belongs to a dish |
| `rest_service_slots` | A seating: date, time, capacity, booked count | Has many reservations |
| `rest_reservations` | A booking: date, slot, party size, contact, status, reference | Belongs to a slot; has many events |
| `rest_reservation_events` | The status history — every transition | Belongs to a reservation |
| `rest_staff` / `rest_sessions` | Staff and their sessions | — |
| `rest_site_settings` | Hours, address, policy notes | — |

**Availability is its own table on purpose:** the kitchen changes what is on
tonight without editing the dish.

## 7. Backend architecture

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · PostgreSQL 19 with RLS.

Capacity is a **capacity model, not an inventory model**: a slot has a capacity
and a booked count, and it expires. The booking transaction re-checks capacity
and moves the counter with one atomic `UPDATE` that takes a row lock, so two
guests racing for the last table cannot both win.

The guest book is protected by row-level security. The public role can insert a
booking and can read back exactly the row whose reference the request published
as its session key — which is also how a guest finds their booking again
without an account. Reading the book as a whole is refused.

Role model: a host owns the reservation book, the kitchen owns the menu, a
manager owns both. A host attempting to change dish availability is refused.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| PostgreSQL 19 (local, embedded) | All data | None | Implemented |
| Reservation notifications | Email and SMS | Provider key | **Not integrated** — the confirmation is on screen and the site says no SMS is sent |
| Image generation | Food and interior photography | Paid credits | **Unavailable (HTTP 402)** — original vector artwork used instead |

## 9. Assumptions and open questions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One location | Single `rest_site_settings` row; the schema supports many | Yes |
| 2 | Reservations, not online ordering | No cart, no delivery | Yes, but a big change |
| 3 | No deposit | A booking is confirmed on request | Yes |
| 4 | Dinner service only, closed Mondays | Yes | Yes |
| 5 | The menu is edited in the admin | Yes | Yes |

## 10. Acceptance criteria

- [x] No cart, checkout, payment, product, variant, coupon, order or inventory table exists.
- [x] Two guests racing for the last table: exactly one wins, and the slot is not oversold.
- [x] Cancelling a booking releases the capacity and writes an event row.
- [x] The public role cannot read the guest book; the staff role can.
- [x] A dish sold out for a date disappears from the public menu and stays in the kitchen board.
- [x] A host is refused the menu-availability change.
- [x] Typecheck, lint, 23 database-backed assertions and the production build all pass.
