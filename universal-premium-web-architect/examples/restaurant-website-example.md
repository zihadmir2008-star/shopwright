# Worked Example — "Build a premium restaurant website."

**This is the skill's own output for that request.**

> "Build a premium restaurant website."

The trap here is the cart. A restaurant site is not a food-delivery marketplace. It
has a **menu** (content, not SKUs), **reservations** (time-bound capacity, not
inventory), and **no checkout at all**. Forcing a cart onto this brief is the second
most common classification error after putting a storefront on a SaaS platform.

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Food service / hospitality | "Restaurant" |
| Website category | **Hospitality marketing site with reservations** | "Premium" implies a brand-led experience; a restaurant site exists to fill tables, not to move SKUs |
| Primary archetype | Restaurant & hospitality | Direct match |
| Secondary archetype | None | — |
| Business objective | Fill tables — drive reservation requests and cover bookings | The measurable action is a booking |
| Primary conversion action | **Reserve a table** (or call) | Not "add to cart" |
| Target audience | Urban professionals, couples, small groups, 25–55 | Typical premium dining audience |
| Price tier | Premium | The modifier — higher spend, so expectations are higher |
| Region | Not stated → single location, one currency | Deferred |

---

## 2. Brand and design direction

**Brand:** *Mesa Clara* — a seasonal neighbourhood dining room.

**Personality:** warm · quiet · generous · unhurried.

**How this differs from the shoe example:**

| Aspect | Footwear | Restaurant | Why |
|---|---|---|---|
| Register | Premium, material, editorial | Warm hospitality — **atmospheric and photographic** | A restaurant sells an evening, not an object |
| Palette | Cognac + warm paper | Deep warm charcoal base + one candlelight amber accent | Low light, candlelight, linen and brass. A light clinical palette would feel like a clinic |
| Type | Cormorant display + Inter | Serif display with generous leading + clean sans for practical text | Menus and prose read best in a serif; times, prices and forms need a neutral |
| Imagery | Product on stone and linen | **Food and interior photography, shot low and warm, with visible steam and texture** | The food *is* the photography. Over-processed flat-lays kill appetite |
| Signature device | The material spec strip | **The tasting-menu card** — a narrow typographic column set like a printed menu, used for the menu, the wine list and the chef's story | One repeated device ties the whole site to the printed artefact |
| Motion | Slow, 250 ms | **Very slow — 400 ms, fade and gentle parallax only** | Evening, unhurried. Nothing bounces |
| Radius | Mixed 12/4 px | Soft 12–16 px on media, **hairline rules elsewhere** | Soft on the photographic, precise on the informational |
| Grid | Product grid | **Asymmetric editorial** — narrow text column, wide image column | A menu is a column, not a grid |

**Anti-patterns to avoid:** the modern "food delivery app" look (card grid of dishes
with prices, orange accents); stock photography of smiling strangers eating; a
carousel before the menu; fake "50+ reviews" badges; a reservation widget bolted onto
a template.

**Content honesty is critical here.** No fake awards, no invented Michelin stars, no
fabricated customer quotes, no fake chef biographies.

---

## 3. Route map

### Public
| Route | Purpose | Notes |
|---|---|---|
| `/` | The evening | Full-bleed interior hero, the tasting menu preview, tonight's availability, the chef, hours |
| `/menu` | The full menu | Sectioned, priced, with daily availability per dish |
| `/menu/[dish]` | A dish | Detail, allergens, dietary tags, photography, the current season |
| `/reservations` | Book a table | Date, party size, time slot, name, contact, notes |
| `/private-dining` | Events and private hire | Rooms, capacities, enquiry form |
| `/wine` | The wine list | By glass and bottle, sommelier notes |
| `/gallery` | The room and the food | Editorial grid |
| `/about` | The story | The chef, the kitchen, sourcing |
| `/contact` | Reach the restaurant | Address, map, phone, hours |
| `/pages/[slug]` | Content | Privacy, terms, accessibility, careers |

### Customer account
`/account` · `/account/reservations` · `/account/reservations/[id]` ·
`/account/profile` · `/sign-in` · `/register` · `/forgot-password`

**No cart. No checkout. No payment.** A reservation deposit, if the restaurant wants
one, is a per-booking optional field — not a cart.

### Admin
`/admin` (today's covers, reservations, dish availability) ·
`/admin/menu` (sections and dishes) · `/admin/menu/dishes/[id]` ·
`/admin/reservations` (the book) · `/admin/reservations/calendar` ·
`/admin/tables` (rooms, tables, capacities) · `/admin/hours` (service hours,
closures) · `/admin/content` (pages, galleries, homepage sections) ·
`/admin/media` · `/admin/staff` · `/admin/settings` (restaurant details, booking
rules, notification templates) · `/admin/audit`

---

## 4. Key data entities

| Entity | Why it exists |
|---|---|
| `restaurants` | One row. The design supports multi-location later, but v1 has one |
| `menu_sections` | "Starter", "Main", "Dessert", "Wine" — ordered |
| `dishes` | Name, description, price (optional), allergens, dietary tags, seasonality, availability |
| `dish_availability` | Per dish per service date — "sold out", "today only", pre-order only |
| `dish_images` | Per dish, ordered, with alt text |
| `allergens` + `dish_allergens` | Structured allergen data, not free text — it powers the filter and the safety note |
| `rooms` | Dining rooms and their capacities |
| `tables` | Physical tables, their room, capacity, and combinability |
| `service_slots` | Generated time slots per date: start time, capacity, booked count |
| `reservations` | Date, slot, party size, name, contact, notes, status, source |
| `guests` | A returning guest's contact details, so booking is faster next time |
| `opening_hours` | Per weekday service times |
| `closures` | Holidays and private events that block booking |
| `staff` / `staff_shifts` | Who is on the floor for a given slot |
| `content_pages` | About, privacy, terms, careers |
| `media` | The library for the gallery and hero images |
| `notifications` | Booking confirmations and reminders |

**Explicitly not modelled:** no `products`, no `product_variants`, no `cart_items`,
no `coupons` with percentages, no `shipments`, no `inventory_movements`.
**No star ratings on dishes** — dish feedback is editorial, not user-generated.

Note that `service_slots` is a **capacity model**, not an inventory model: a slot has
capacity and a booked count, and it expires. That is a different mechanic from selling
stock, and it is why the ecommerce blueprint does not apply here.

---

## 5. Backend and security decisions

| Decision | Reason |
|---|---|
| Reservations are created by a Server Action that **re-checks slot capacity inside a transaction** | Two guests booking the last 8:00 table must not both succeed |
| Slot capacity is derived from `tables` and `staff_shifts`, then cached in `service_slots` | Recomputing capacity on every request is wasteful; the cache must be refreshed when tables or shifts change |
| Bookings carry a public reference (`MR-8F2K9Q`) plus a confirmation token | The reference is short enough to read over the phone; the token authorises cancelling or changing it without an account |
| An account is **optional** for booking | Requiring an account to reserve a table loses bookings. The guest's email becomes the identity |
| Public booking form is rate limited per email and IP | Prevents slot exhaustion by a bot |
| Staff see the guest book; the public never sees other guests' details | A private booking list is personal data |
| Allergen data is structured and shown on the dish page, and copied into the booking confirmation | Safety-critical information must not be free text |
| Notifications are queued, not sent inline | A slow email provider must not block a booking |
| The admin app requires MFA for staff | Covers the guest list |

---

## 6. Admin surface

| Module | Restaurant-specific content |
|---|---|
| Overview | Tonight's covers, occupancy, no-show rate, top dishes, reservation source mix |
| Menu | Sections and dishes, drag ordering, per-dish availability, photo, allergens |
| Reservations | The book: today, this week, by status; confirm, seat, cancel, no-show |
| Reservations calendar | Slot grid per date with remaining capacity — the "floor plan" view |
| Tables | Rooms, tables, capacities, which tables can be joined |
| Hours | Service hours per weekday, special openings, closures, blackout dates |
| Content | Homepage sections, story pages, gallery |
| Media | Library |
| Staff | Staff accounts and roles; floor assignments |
| Settings | Restaurant details, address, map, booking rules (slot length, lead time, max party), notification templates, deposit rules |
| Audit | Every administrative action |

**Deliberately absent:** product management, category trees, coupons, shipping,
inventory, refunds. The equivalents here are dishes/sections, service slots, and
deposits.

---

## 7. The five journeys to test

1. **Land → read the menu → open a dish (allergens visible) → reserve a table → get a
   confirmation.** The primary path.
2. **Booking capacity.** Fill a slot, then attempt to book it again — the second
   attempt must fail cleanly and offer the next slot.
3. **Guest booking without an account.** The reservation is created, the confirmation
   is sent, and the guest can look it up with the reference.
4. **Staff mark a dish sold out.** It disappears from the public menu and is marked
   unavailable in the admin, without editing the dish record.
5. **Admin changes opening hours for a date.** Existing bookings for that date are
   flagged rather than silently orphaned.

---

## 8. Assumptions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One location | Single `restaurants` row; the schema supports many | Yes |
| 2 | Reservations, not online ordering | No cart, no delivery | Yes, but a big change |
| 3 | No deposit | Payment not required to reserve | Yes |
| 4 | Tables are combinable | `tables.can_join_with` | Yes |
| 5 | Dinner service only | Lunch added later | Yes |
| 6 | Email is the notification channel | One provider | Yes |
| 7 | Menu is edited in the admin | No third-party menu sync | Yes |
| 8 | The site is one language | English | Yes — the bilingual pattern is in `references/seo-and-content.md` |

---

## 9. Questions that would be asked

1. **Reservations only, or also online ordering for takeaway?**
   *Why it matters:* takeaway needs a cart, a payment flow, a kitchen-order queue and
   a pickup-time model — a substantially different build. **Default:** reservations
   only.
2. **How many covers per service, and how long is a sitting?**
   *Why it matters:* drives slot generation and capacity. **Default:** 90-minute
   sittings, capacity derived from tables.
3. **Is a deposit required to confirm?**
   *Why it matters:* determines whether payments are needed at all.
   **Default:** no deposit; the reservation is confirmed on booking.

---

## 10. Acceptance criteria

**Public**
- [ ] The menu is sectioned, priced where relevant, and each dish shows allergens and
      its current availability.
- [ ] Sold-out dishes are marked unavailable and cannot be ordered as available.
- [ ] A guest can reserve a table without creating an account and receives a
      confirmation with a reference.
- [ ] The site states real hours, a real address and a real phone number.

**Capacity**
- [ ] Two guests booking the last table at the same slot — only one succeeds, and the
      other is offered alternatives.
- [ ] Slot capacity updates immediately after a booking is confirmed.
- [ ] Cancelling a booking releases the capacity.

**Admin**
- [ ] Staff can view, confirm, seat, cancel and mark no-show for a reservation.
- [ ] A dish can be marked sold out without editing it.
- [ ] The calendar view shows remaining capacity per slot.
- [ ] Every administrative action writes an audit log entry.

**Quality**
- [ ] All six viewports reviewed with no overflow and no console errors.
- [ ] axe-core reports no serious or critical violations.
- [ ] No fabricated awards, reviews, chef quotes or certifications anywhere.
- [ ] Photography has alt text; the site works with images disabled.

Related: `references/industry-archetypes.md` ·
`references/admin-dashboard-blueprint.md` · `references/design-system-playbook.md` ·
`references/seo-and-content.md` · `templates/project-brief.md`
