# Project Brief — Alden Rowe

**Scenario F** · "Build a premium creative portfolio website." · Archetype 9 (Portfolios)

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Creative / design | "Creative portfolio" |
| Website category | **Brochure site** | Not commerce, not an application |
| Primary archetype | **Portfolios** | Direct match |
| Secondary archetype | None | — |
| Business objective | Win enquiries from people commissioning work | The measurable action is a form submission |
| Primary conversion action | **Send an enquiry** | Not "add to cart" |
| Target audience | Creative directors and clients, time-poor, sceptical | They judge in fifteen seconds |
| Price tier | Premium | The modifier, and the rate the work commands |
| Region / locale | Not stated → English, one locale | Deferred |

## 2. Brand and positioning

**Alden Rowe** — an independent design practice. Personality: deliberate,
typographic, unhurried.

Positioning line: *"Design for things that have to last."*

The premise: a portfolio is the only case study that matters, so the site shows
the work first and talks second. Everything else — process, services, availability —
is present, but subordinate.

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Expressive, editorial, personal | Archetype 9 register |
| Type direction | High-contrast didone (Bodoni Moda) display + geometric sans (Jost) for UI. A didone reads as deliberate rather than friendly, which is the point. | — |
| Palette direction | Warm paper `#f3efe7`, ink `#17130f`, a single vermilion `#d8452a` used for one emphasis per viewport | — |
| Imagery direction | The work itself; original deterministic vector artwork where photography is unavailable | — |
| Signature device | The **index row**: a number, a name, a dotted leader — the shape of a printed contents page | — |
| Motion personality | Expressive, 520 ms, clip-path reveal; disabled entirely under `prefers-reduced-motion` | — |

**Deliberately not:** a three-card services grid, a "Shop" link, a pricing table,
oversized centred hero copy, or animation that delays reading.

## 4. Key user journeys

1. Land → read the selected work → open a case study → read the story → send an enquiry.
2. Filter the work by discipline — the filter is a URL, so an index can be shared.
3. Send an enquiry — validated on the server, rate limited, honeypot-filtered, stored
   privately in the studio's inbox.
4. A draft project is unreachable from the public site and still listed in the studio.
5. Keyboard and reduced motion: every control is reachable, and the reveals are off
   when the visitor asks for that.

## 5. Page inventory

### Public

| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Home | Intro and selected work | Hero, index rows, practice, contact CTA | No |
| `/work` | Index | Every published project, filterable | Discipline chips, project index | No |
| `/work/[slug]` | Case study | The work in full | Gallery, narrative, client, year | No |
| `/about` | Studio | The practice and the services | Story, capabilities, facts | No |
| `/contact` | Enquiry | The conversion action | Form, studio details, retention note | No |

### Admin

| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | Studio console | Projects and the enquiry inbox | Owner only |

**No cart. No checkout. No price. No SKU.** The database contains no product,
variant, cart, order, payment, coupon or inventory table, and the test suite fails
if one appears.

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `pf_projects` | A case study: title, discipline, client, year, summary, body, status, accent, seed | Has many `pf_project_images` |
| `pf_project_images` | The gallery, with alt text and an order | Belongs to a project |
| `pf_services` | What the studio offers — described, never priced | — |
| `pf_contact_messages` | The enquiry | — |
| `pf_site_settings` | Studio name, tagline, contact details, availability | — |
| `pf_owners` / `pf_sessions` | The one person who can edit, and their sessions | — |

## 7. Backend architecture

Next.js 16 App Router · React 19 · TypeScript strict · Tailwind v4 · PostgreSQL 19
with row-level security · scrypt session passwords with SHA-256-hashed tokens in
an httpOnly cookie.

The public role (`pf_anon`) may read published projects and insert contact
messages; it may not read a single enquiry. The studio role reads the inbox and
the owner role writes. A draft project is invisible to the public because the
policy hides the row, not because the interface filters it.

One narrow write path exists for the public: the contact form. It carries a
single-use token published as the session key, so the inserter can read back
exactly its own row and nothing else.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| PostgreSQL 19 (local, embedded) | All data | None | Implemented |
| Email delivery | Enquiry notification | SMTP provider | **Not integrated** — the UI says so |
| Image generation | Photography | Paid credits | **Unavailable (HTTP 402)** — original vector artwork used instead |

## 9. Assumptions and open questions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One person edits the content | Owner-only permissions | Yes |
| 2 | Case-study content is plain text with a safe Markdown subset | Yes | Yes |
| 3 | No newsletter | Single enquiry form | Yes |
| 4 | One locale | English | Yes |

## 10. Acceptance criteria

- [x] No product, variant, cart, order, payment, coupon or inventory table exists.
- [x] A draft project does not resolve for the public and is visible in the studio.
- [x] The enquiry form validates on the server, is rate limited and drops honeypot submissions.
- [x] The public role cannot read a single enquiry.
- [x] Every image has alt text; `prefers-reduced-motion` removes the reveals.
- [x] Typecheck, lint, 15 database-backed assertions and the production build all pass.
