# Project Brief — Northquay

**Scenario E** · "Build a premium real estate platform." · Archetype 14 (Real estate)

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Property | "Real estate platform" |
| Website category | **Search platform with a lead funnel** | A platform aggregates many agents' listings |
| Primary archetype | **Real estate** | Direct match |
| Secondary archetype | None | — |
| Business objective | Match a buyer to a listing and hand the lead to the agent | The measurable action is a viewing request |
| Primary conversion action | **Request a viewing** | Not "add to cart" |
| Target audience | Buyers with real money and little time; agents who need leads | High consideration, phone-first |
| Price tier | Premium | The modifier, and the prices |
| Region / locale | Not stated → one currency, one locale | Deferred |

## 2. Brand and positioning

**Northquay** — a property practice along the northern waterfront.
Personality: plain, spatial, documentary.

The premise: a buyer filtering property wants facts and space, not adjectives.
The site therefore leads with the filter bar and keeps it on screen.

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Plain, image-rich, documentary | Archetype 14 register |
| Type direction | `Newsreader` display with `Outfit` for UI. A serif gives the page an editorial address; the sans keeps the filters legible. | — |
| Palette direction | Cool paper `#f1f3f2`, deep teal `#0d6e63`, brass `#9a7414` for price | — |
| Imagery direction | Large property photography — **original deterministic vector artwork** here, because the image generator returns HTTP 402 | — |
| Signature device | The **persistent filter bar**: price, bedrooms, type and area, always visible, with live facet counts | — |
| Motion personality | Flat and fast, 150 ms, no layout shift | — |

**Deliberately not:** a card wall of unsearchable listings, lifestyle filler
photography, a carousel before the search, or prices without the size and the
location.

## 4. Key user journeys

1. Land → filter → read the list → open a listing → request a viewing.
2. The counts beside the filters always equal the number of results underneath.
3. The agent's dashboard shows only that agent's leads.
4. An expired listing disappears from the public site and stays on the staff
   pipeline, because the pipeline is a working document.
5. Save a search without an account.

## 5. Page inventory

### Public

| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Search home | Filter-first entry | Filter bar, results | No |
| `/properties` | Results | Every published listing, with a schematic map | Filter bar, list, map panel | No |
| `/properties/[slug]` | Listing | The property in full | Gallery, features, agent card, viewing request | No |
| `/agents`, `/agents/[slug]` | The people | Who holds the listings | Agent cards, listings | No |
| `/saved` | Saved searches | Keep a filter set | Form | No |

### Admin

| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | Agent console | The listing pipeline and the lead book | Agent (own) / broker (all) |

**No basket. No payment.** The database contains no product, variant, cart,
order, payment, coupon, inventory or shipment table, and the suite fails if one
appears.

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `re_properties` | The listing: price, size, type, location, description, features, status | Belongs to an agent; has many media |
| `re_property_media` | The gallery, with alt text | Belongs to a property |
| `re_agents` | A person who holds listings and receives leads | Has many properties and viewings |
| `re_viewings` | The lead: who wants to see what, when, and how to reach them | Belongs to a property and an agent |
| `re_saved_searches` | A visitor's filter set against an email address | — |
| `re_site_settings` | Agency details, hours, the fair-housing statement | — |
| `re_agent_sessions` | Hashed session tokens | Belongs to an agent |

## 7. Backend architecture

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · PostgreSQL 19 with RLS.

**Publication is a policy, not a filter.** The public role sees
`status = 'published'` and nothing else, so a draft or an expired listing cannot
be reached by guessing a slug. The staff role sees the whole pipeline.

**Facet counts cannot drift from the result set** because the result query and
the count query are built from one shared WHERE-clause builder and both run as
the public role.

**A lead belongs to one agent.** The viewing row carries the agent id and the
policy scopes the read to the signed-in agent. The agent a lead belongs to is
resolved from the property on the server, never from the request.

Viewing requests are validated and rate limited on the server, and a request
against an unpublished property is refused — the property simply does not
resolve for the public role.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| PostgreSQL 19 (local, embedded) | All data | None | Implemented |
| Map provider | Map and search | Provider key | **Not integrated** — a schematic plot of the listings' own coordinates, labelled as such on the page |
| Email and SMS | Confirming a viewing | Provider key | **Not integrated** — the request is recorded and shown in the agent's console |
| Image generation | Property photography | Paid credits | **Unavailable (HTTP 402)** — original vector artwork used instead |

## 9. Assumptions and open questions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One currency, one locale | Yes | Partly |
| 2 | No map provider | A schematic coordinate plot, labelled | Yes |
| 3 | Viewings are free | No deposit, no payment | Yes |
| 4 | A lead needs no account | The email is the identity | Yes |
| 5 | One agent per listing | Yes | Yes |

## 10. Acceptance criteria

- [x] No cart, order, payment, product, variant, coupon, inventory or shipment table exists.
- [x] Filter counts equal the result set, for the unfiltered search, a type filter and a price band.
- [x] An expired listing and a draft listing are both unreachable from the public site and both visible to staff.
- [x] One agent cannot read another agent's viewing requests.
- [x] A viewing request against an unpublished property is refused.
- [x] Typecheck, lint, 19 database-backed assertions and the production build all pass.
