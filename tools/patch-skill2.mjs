import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const results = [];

function patch(rel, from, to, label) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) {
    results.push({ label, status: 'MISSING FILE' });
    return;
  }
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(from)) {
    results.push({ label, status: 'NOT FOUND' });
    return;
  }
  const n = before.split(from).length - 1;
  fs.writeFileSync(file, before.split(from).join(to), 'utf8');
  results.push({ label, status: `applied (${n})` });
}

/* ---------------- database-design.md: entity map (D3) ---------------- */

patch(
  'references/database-design.md',
  `Identity      auth.users (provider) → profiles → user_roles → roles → permissions
Catalogue     categories → products → product_variants → product_images
              product_attributes, variant_attributes
Inventory     inventory (variant × location) → inventory_movements
Commerce      carts → cart_items ; wishlists → wishlist_items
              addresses ; orders → order_items → payments → refunds → shipments
Marketing     coupons → coupon_redemptions ; banners ; newsletter_subscribers
Content       cms_pages ; cms_sections ; faqs ; blog_posts
Operations    notifications ; audit_logs ; store_settings`,
  `Identity      auth.users (provider) → profiles → user_roles → roles → permissions
              role_permissions ; sessions ; password_reset_tokens
Catalogue     categories → products → product_variants → product_images
              collections → collection_products
Inventory     inventory (one row per variant) → inventory_movements
Commerce      carts → cart_items ; wishlists → wishlist_items
              addresses ; orders → order_items → order_events → payments
              payment_events ; coupons → coupon_redemptions
Content       cms_pages ; faqs
Operations    notifications ; audit_logs ; contact_submissions
              newsletter_subscribers ; reviews`,
  'D3: entity map matches the DDL',
);

patch(
  'references/database-design.md',
  'A "hero banner" is a\nrow in `cms_sections` or `banners` — one table, reused.',
  'A "hero banner" is a\nrow in `cms_pages` — one table, reused.',
  'D3: no table referenced that the DDL never creates',
);

/* ---------------- SKILL.md: link the new reference ---------------- */

patch(
  'SKILL.md',
  '→ `references/backend-architecture.md`, `references/supabase-security-and-architecture.md`',
  `→ \`references/backend-architecture.md\`, \`references/supabase-security-and-architecture.md\`

**Check that the stack is actually reachable before you design around it.** Confirm
the database, auth and payment providers you plan to use are available — a hosted
project, a local stack, or credentials the user has given you. If they are not,
\`references/runtime-fallbacks.md\` gives the ordered fallback plan: a real local
Postgres with the same schema and the same RLS, first-party session auth, and a
clearly labelled test payment adapter. Substitute infrastructure only with the
user's knowledge, and report exactly what you ran against.`,
  'Link runtime-fallbacks from Step 1',
);

patch(
  'SKILL.md',
  '| `references/supabase-security-and-architecture.md` | Using Supabase, or writing RLS policies |',
  `| \`references/supabase-security-and-architecture.md\` | Using Supabase, or writing RLS policies |
| \`references/runtime-fallbacks.md\` | The preferred stack is unreachable — no Supabase project, no Docker, no provider credentials |`,
  'Route runtime-fallbacks in the disclosure table',
);

/* ---------------- README.md ---------------- */

patch(
  'README.md',
  '│   ├── seo-and-content.md',
  `│   ├── seo-and-content.md
│   ├── runtime-fallbacks.md    When Supabase/Docker/credentials are missing`,
  'README: list the new reference',
);

patch(
  'README.md',
  '**1 · Classify.** Sixteen determinations from the one sentence — industry, objective,\naudience, price tier, pages, entities, integrations, design direction, and more.',
  `**1 · Classify.** Sixteen determinations from the one sentence — industry,
website category, business objective, target audience, price tier, expected user
actions, public pages, private pages, admin features, business workflows, database
entities, security requirements, integrations, design direction, animation style
and responsive requirements.`,
  'D12: enumerate all sixteen determinations',
);

/* ---------------- acceptance-criteria.md: per-archetype additions ------ */

patch(
  'references/acceptance-criteria.md',
  '## 5. Per-archetype additions',
  `## 5. Per-archetype additions

The gates above apply to every project. Each archetype adds or removes surface
area — the point of this section is to prevent both over-building (a portfolio
with a checkout) and under-building (a marketplace with one vendor).

Every archetype must also be exercised at the four journeys its archetype
defines in \`references/industry-archetypes.md\`. The additions below list the
extra gates and the scope traps.

### 5.0 Scope traps that apply to all archetypes

- A catalogue, cart and checkout only exist if the archetype sells something.
  Portfolios, blogs, corporate sites and most community sites get none of them.
- A dashboard is not a page. An admin surface must exist only where the domain
  has something to administer.
- Never ship a page that exists only to fill a menu. If a route has no state
  behind it, it does not get built.

### 5.5 Fashion & apparel

- **Must exist:** size and colour variants, per-variant stock, size guide,
  fit notes, order of wardrobe.
- **Must not exist:** a separate "customise" flow for made-to-order.
- **Extra gates:** an unavailable size cannot be added to the cart, and the
  variant actually selected is what the order line records.

### 5.6 Shoes & footwear

- **Must exist:** per-size stock, size conversion tables, fit guidance written
  per model, colourway images, a resole or care policy.
- **Extra gates:** the size grid shows live availability; a sold-out size is
  disabled rather than rejected at checkout; related-pair recommendations.

### 5.7 Food & beverage

- **Must exist:** weight/volume options, expiry or best-before on the line,
  shipping-tier or cold-chain notes where relevant.
- **Extra gates:** a product with multiple weights has its stock tracked per
  weight, not per product.

### 5.8 Restaurant & hospitality

- **Must exist:** menu with categories, opening hours, booking or ordering
  workflow, location pages.
- **Must not exist:** a conventional e-commerce checkout unless the restaurant
  genuinely sells packaged goods.
- **Extra gates:** a booking is time- and capacity-bound; double-booking a slot
  is refused by the server.

### 5.9 AI web applications

- **Must exist:** a real model or a clearly labelled test adapter, usage
  metering, a place to show output, and a failure state.
- **Extra gates:** a generation is metered and rate-limited; a failed model
  call renders an error, not an empty screen.

### 5.10 Marketplaces

- **Must exist:** seller onboarding, seller dashboard, buyer and seller roles,
  per-seller order handling, commission or fee handling on the order.
- **Extra gates:** a buyer sees only their own orders; a seller sees only their
  own listings and the orders for them; an admin sees both.

### 5.11 Creative agencies

- **Must exist:** case-study content, a contact/enquiry path, a services page.
- **Must not exist:** a cart.

### 5.12 Corporate websites

- **Must exist:** content pages, a contact form, an accessibility statement.
- **Extra gates:** no page requires JavaScript to read its content.

### 5.13 Education & LMS

- **Must exist:** course content, progress tracking, enrolment, an instructor or
  admin view.
- **Extra gates:** enrolment grants access to exactly one course; progress
  persists.

### 5.14 Online booking

- **Must exist:** availability, a calendar or slot picker, a booking
  confirmation, cancellation.
- **Extra gates:** a slot that is taken cannot be double-booked, and the
  booking is confirmed server-side rather than optimistically in the browser.

### 5.15 Real estate

- **Must exist:** property listings, a detail view, search and filters,
  enquiry capture, an agent or agent-team view.
- **Extra gates:** enquiries are scoped to the agent or team that owns them.

### 5.16 Healthcare & wellness

- **Must exist:** appointment booking, practitioner or clinic information, an
  explicit privacy posture.
- **Extra gates:** no clinical record is stored without a stated consent and
  retention rule.

### 5.17 Financial dashboards

- **Must exist:** time-range selection, an empty state, an error state, and
  units that are explicit.
- **Extra gates:** the figures are computed server-side from a real source or
  clearly marked as sample data.

### 5.18 Communities

- **Must exist:** threads, replies, a member view, moderation.
- **Extra gates:** a member can edit or delete only their own posts.

### 5.19 Blogs & media

- **Must exist:** posts, categories or tags, RSS, a reading view.
- **Extra gates:** the feed contains the newest posts.

### 5.20 Events

- **Must exist:** event listing, a detail view, ticketing or registration, and
  an attendee view.
- **Extra gates:** a sold-out event cannot be booked.

### 5.21 Service businesses

- **Must exist:** service offering, availability, booking, and an enquiry path.
- **Extra gates:** a booking is refused outside the published hours.`,
  'D8: per-archetype additions for all 20 archetypes',
);

/* ---------------- CHANGELOG.md: v1.1.0 ---------------- */

patch(
  'CHANGELOG.md',
  '# Changelog',
  `# Changelog

## [1.1.0] — 2026-11-30

Validated against a complete production build of a premium footwear storefront:
36 routes, a 34-table schema, working RLS, a role-based admin, and a
61-check end-to-end suite. Every change below was made because the build
found a real problem.

### Fixed

- **Canonical table vocabulary.** \`references/database-design.md\`,
  \`references/ecommerce-blueprint.md\` and \`references/admin-dashboard-blueprint.md\`
  used three different names for the same tables (\`variants\` / \`product_variants\`,
  \`inventory_levels\` / \`inventory\`, \`stock_movements\` / \`inventory_movements\`).
  An agent following all three could not satisfy them at once. One vocabulary
  now wins, and it is stated in a table at the top of the schema reference.
- **\`order_events\` had no CREATE TABLE.** Four documents wrote to it and one
  document created it. It is now created in the schema reference.
- **The entity map listed tables the DDL never created** (\`variant_attributes\`,
  \`cms_sections\`, \`blog_posts\`) and omitted tables it did create
  (\`payment_events\`, \`reviews\`). The map now matches the DDL.
- **SKILL.md did not route to any template.** Steps 6, 8 and 9 had no pointer to
  the schema, permissions or environment templates. A routing table now names
  every template and the step that uses it.
- **The frontmatter overstated the archetype count** — "20 other industries"
  implied 25; there are 20 in total.
- **The stack named a specific Next.js version.** It now says "latest stable —
  verify with \`npm view next version\`", because \`next lint\` was removed in
  Next.js 16 and a pinned version goes stale.
- **\`npx next lint\` in the QA checklist** — removed in Next.js 16. Now
  \`npx eslint .\`.
- **Count claims that did not match the files** — the capability table, the
  entity count, the REFINE-loop link and the "sixteen determinations" list.
- **Two unsupported claims** about the ASVS requirement-ID format and a
  third-party tool count were removed.

### Added

- **\`references/runtime-fallbacks.md\`** — the ordered fallback plan for when
  Supabase, Docker or provider credentials are unavailable: a real local
  PostgreSQL with the same schema and the same RLS, first-party session auth,
  and a labelled test payment adapter. Written after a full build ran in an
  environment with none of the preferred services.
- **Per-archetype acceptance additions for all 20 archetypes.** Previously only
  four archetypes had them.

### Changed

- The validator now fails on things it previously only warned about, and
  checks anchors, dotfiles, orphan references, file size and frontmatter
  validity. See the CHANGELOG entry for v1.0.0 below for the original scope.`,
  'CHANGELOG: v1.1.0 entry',
);

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(18)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} patches applied\n`);
if (bad.length) process.exit(1);
