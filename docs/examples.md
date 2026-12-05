# Examples

## What an invocation looks like

The skill activates on an ordinary request. You do not have to name it.

> "Build a premium shoe-selling website."

The agent then:

1. classifies the request → archetype **3 · Shoes & footwear**;
2. writes `docs/project-brief.md`;
3. loads `references/footwear-ecommerce-blueprint.md`,
   `references/design-system-playbook.md`,
   `references/admin-dashboard-blueprint.md`,
   `references/database-design.md`,
   `references/authentication-and-rbac.md`,
   `references/application-security.md` and
   `references/testing-and-quality-assurance.md` — and **no others**;
4. generates a brand, a design system and a token file;
5. writes the route map, the 34-table schema and the permission matrix;
6. builds the storefront, the backend and the admin;
7. runs the security pass and the QA gate;
8. reports what was verified and what was not.

That is what the showcase in this repository is: one run of exactly that
sequence, for exactly that prompt.

## The twenty archetypes

| # | Archetype | What changes |
|---|---|---|
| 1 | Ecommerce & retail | Full catalogue, cart, checkout, customer account, admin |
| 2 | Fashion & apparel | Size + colour variants, lookbook, fit guidance |
| 3 | Shoes & footwear | Per-size stock, size conversion, fit notes, colourways, resole policy |
| 4 | Food & beverage | Weight options, expiry, delivery tiers |
| 5 | Restaurant & hospitality | Menu, hours, bookings, no conventional checkout |
| 6 | SaaS platforms | Auth, subscriptions, usage metering, no cart |
| 7 | AI web applications | Model adapter, streaming, usage limits, failure states |
| 8 | Marketplaces | Seller onboarding, seller dashboard, commissions |
| 9 | Portfolios | Case studies, no cart |
| 10 | Creative agencies | Work index, enquiry path |
| 11 | Corporate websites | Content pages, contact form, accessibility statement |
| 12 | Education & LMS | Courses, enrolment, progress, instructor view |
| 13 | Online booking | Availability, slots, confirmation, cancellation |
| 14 | Real estate | Listings, map, filters, enquiry, agent view |
| 15 | Healthcare & wellness | Appointments, practitioners, stated privacy posture |
| 16 | Financial dashboards | Time ranges, units, empty and error states |
| 17 | Communities | Threads, replies, moderation |
| 18 | Blogs & media | Posts, tags, RSS |
| 19 | Events | Listings, tickets, attendees |
| 20 | Service businesses | Availability, booking, enquiry |

Each archetype has its own acceptance additions in
`references/acceptance-criteria.md` §5 — what must exist, what must **not**
exist, and the extra gates.

## The four worked examples

These are shape references, not content to copy.

| Example | Shows |
|---|---|
| `examples/shoe-ecommerce-example.md` | A variant-heavy catalogue: routes, entities, admin surface, five journeys, three questions worth asking |
| `examples/saas-platform-example.md` | The same structure for a product with no cart |
| `examples/restaurant-website-example.md` | Menus and bookings instead of products |
| `examples/marketplace-example.md` | Two seller roles, per-seller order scoping, payouts |

## What the release actually produced

One full run, for the footwear archetype, in
[`showcase/footwear-store/`](../showcase/footwear-store):

- 30 storefront pages (5 of them account pages), plus a 14-page admin whose
  navigation has 11 modules;
- a 34-table PostgreSQL schema with RLS on every table;
- 8 roles and 13 permissions;
- server-authoritative cart and checkout;
- 19 RLS isolation tests and 61 end-to-end checks, all passing;
- 25 matched-viewport comparisons against the reference.

The acceptance report records exactly what was verified and what was not:
[`validation/final-acceptance-report.md`](../validation/final-acceptance-report.md).
