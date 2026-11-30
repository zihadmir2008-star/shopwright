import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const results = [];

function patch(rel, from, to, label) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) {
    results.push({ label, rel, status: 'MISSING FILE' });
    return;
  }
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(from)) {
    results.push({ label, rel, status: 'NOT FOUND' });
    return;
  }
  const occurrences = before.split(from).length - 1;
  const after = before.split(from).join(to);
  fs.writeFileSync(file, after, 'utf8');
  results.push({ label, rel, status: `applied (${occurrences})` });
}

function insertAfter(rel, anchor, addition, label) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(anchor)) {
    results.push({ label, rel, status: 'ANCHOR NOT FOUND' });
    return;
  }
  fs.writeFileSync(file, before.replace(anchor, anchor + addition), 'utf8');
  results.push({ label, rel, status: 'applied' });
}

/* ================================================================== */
/* SKILL.md                                                            */
/* ================================================================== */

patch(
  'SKILL.md',
  'marketplaces, portfolios and 20 other industries.',
  'marketplaces, portfolios and 15 other industries.',
  'D5: description industry count',
);

patch(
  'SKILL.md',
  'Default stack for a new full-stack project: **Next.js 15 (App Router) + React 19 +',
  'Default stack for a new full-stack project: **Next.js — latest stable, verify with `npm view next version` — (App Router) + React 19 +',
  'D14: do not hardcode an obsolete Next.js version',
);

patch(
  'SKILL.md',
  '  version: "1.0.0"',
  '  version: "1.1.0"',
  'v1.1.0 version bump',
);

patch(
  'SKILL.md',
  `Templates live in \`templates/\`; worked examples for four very different industries
live in \`examples/\`. Read an example when you want to see the *shape* of a finished
artifact (e.g. \`examples/shoe-ecommerce-example.md\`) — not to copy its content.`,
  `Templates live in \`templates/\`; worked examples for four very different industries
live in \`examples/\`. Read an example when you want to see the *shape* of a finished
artifact (e.g. \`examples/shoe-ecommerce-example.md\`) — not to copy its content.

| Template | Use it at | Produces |
|---|---|---|
| \`templates/project-brief.md\` | Step 3 | The written brief: classification, assumptions, open questions |
| \`templates/design-system-template.md\` | Step 5 | The token sheet: palette, type, spacing, motion |
| \`templates/database-schema-template.md\` | Step 6 | Entities, enums, indexes, RLS inventory, migration plan |
| \`templates/admin-permissions-template.md\` | Step 9 | Roles, permission matrix, staff lifecycle, audit taxonomy |
| \`templates/security-checklist.md\` | Step 11 | The ASVS-mapped review sheet and its result table |
| \`templates/qa-checklist.md\` | Step 12 | Build gates, journey run sheets, result table |
| \`templates/env.example.template\` | Step 1 | A sanitised \`.env.example\` with no real values |`,
  'D7: route every template from SKILL.md',
);

/* ================================================================== */
/* database-design.md                                                  */
/* ================================================================== */

insertAfter(
  'references/database-design.md',
  '## 1. The method',
  `
### 1.0 Canonical vocabulary

Every document in this package uses the **same table names**. When you implement a
project, these are the names to create — do not invent synonyms per document.

| Concept | Canonical table | Notes |
|---|---|---|
| Product | \`products\` | One row per sellable model |
| Sellable option | \`product_variants\` | A colour/size combination with its own SKU and price |
| Product media | \`product_images\` | \`variant_id\` is nullable for model-level images |
| Taxonomy | \`categories\`, \`collections\`, \`collection_products\` | |
| Stock, current | \`inventory\` | **One row per variant.** \`on_hand\`, \`reserved\`, \`reorder_point\` |
| Stock, ledger | \`inventory_movements\` | Immutable; every adjustment writes one row |
| Order header | \`orders\` | Money in integer minor units |
| Order line | \`order_items\` | |
| Order timeline | \`order_events\` | **Created by this file** — see §2 |
| Payment | \`payments\`, \`payment_events\` | |
| Customer identity | \`profiles\`, \`user_roles\`, \`roles\`, \`permissions\`, \`role_permissions\` | |
| Order event log | \`order_events\`, \`audit_logs\` | \`audit_logs\` is the admin-side ledger |

Two deliberate departures from the wider ecosystem, and why:

- **Stock is one row per variant, not one row per (variant, location).** A single
  stock location is the default because it is what most single-workshop shops
  actually have. If you need multiple locations, add a \`locations\` table and
  change \`inventory\` to a composite primary key \`(variant_id, location_id)\`;
  every other document already reads stock through the \`inventory\` table, so
  nothing else changes.
- **Variants carry explicit columns, not a JSONB \`attributes\` blob.**
  \`product_variants\` has \`color_name\`, \`color_hex\`, \`size_label\` and
  \`size_sort\`, so sizes can be filtered and ordered in SQL. A JSONB \`attributes\`
  model is a legitimate alternative for catalogues with many option axes — if you
  use it, say so in the brief and keep the table name \`product_variants\`.

If a document you are reading disagrees with this table, **this table wins**.
`,
  'D1: canonical vocabulary section',
);

insertAfter(
  'references/database-design.md',
  '## 2. Core commerce schema',
  `
### 2.0 Order events

The order timeline is a first-class table. Several other documents write to it,
so it is created here rather than in each of them.

\`\`\`sql
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status order_status not null,
  note text,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index order_events_order_idx on public.order_events (order_id, created_at);
\`\`\`

Every status transition writes one row here and one row in \`audit_logs\`. The
timeline a customer sees is this table; the timeline an administrator sees is
\`audit_logs\`.
`,
  'D2: create the missing order_events table',
);

/* ================================================================== */
/* ecommerce-blueprint.md                                              */
/* ================================================================== */

patch(
  'references/ecommerce-blueprint.md',
  `create table public.locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  country char(2) not null
);

create table public.inventory_levels (
  variant_id uuid not null references public.variants (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  reorder_point integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (variant_id, location_id)
);

create index variants_product_id_idx on public.variants (product_id);
create index variants_attributes_idx on public.variants using gin (attributes);
create index inventory_levels_variant_idx on public.inventory_levels (variant_id);`,
  `-- Canonical stock model (see references/database-design.md §1.0).
-- One row per variant: a single stock location is the default.
create table public.inventory (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  on_hand integer not null default 0 check (on_hand >= 0),
  reserved integer not null default 0 check (reserved >= 0),
  reorder_point integer not null default 0,
  updated_at timestamptz not null default now(),
  check (on_hand - reserved >= 0)
);

create index product_variants_product_id_idx on public.product_variants (product_id);
create index product_variants_attributes_idx on public.product_variants using gin (attributes);`,
  'D1: canonical inventory table in the ecommerce blueprint',
);

patch(
  'references/ecommerce-blueprint.md',
  `from public.variants v
left join public.inventory_levels i on i.variant_id = v.id
where v.is_active
group by v.id, v.product_id;`,
  `from public.product_variants v
left join public.inventory i on i.variant_id = v.id
where v.is_active;`,
  'D1: availability view uses canonical names',
);

patch(
  'references/ecommerce-blueprint.md',
  '`cart_items` joined to `variants` joined to `inventory_levels`',
  '`cart_items` joined to `product_variants` joined to `inventory`',
  'D1: cart derivation uses canonical names',
);

patch(
  'references/ecommerce-blueprint.md',
  '(`inventory_levels.on_hand - reserved`)',
  '(`inventory.on_hand - reserved`)',
  'D1: stock read uses canonical name',
);

/* ================================================================== */
/* admin-dashboard-blueprint.md                                        */
/* ================================================================== */

patch(
  'references/admin-dashboard-blueprint.md',
  `create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  quantity_delta integer not null,          -- negative = out, positive = in
  reason text not null check (reason in (
    'purchase','sale','return','adjustment','transfer_in','transfer_out',
    'damage','write_off','reservation','release'
  )),
  reference_type text,
  reference_id text,
  actor_id uuid references auth.users (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index stock_movements_variant_idx on public.stock_movements (variant_id, created_at desc);`,
  `-- Canonical stock ledger (see references/database-design.md §1.0).
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  delta integer not null,                   -- negative = out, positive = in
  reason inventory_reason not null check (reason in (
    'restock','sale','return','adjustment','damage','reservation'
  )),
  reference_type text,
  reference_id text,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index inventory_movements_variant_idx
  on public.inventory_movements (variant_id, created_at desc);`,
  'D1: canonical inventory ledger in the admin blueprint',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`inventory_levels` is the current state; `stock_movements` is the immutable ledger.',
  '`inventory` is the current state; `inventory_movements` is the immutable ledger.',
  'D1: ledger/current-state names agree',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`inventory_levels`, `variants`, `locations`, `stock_movements`, `restock_notifications`',
  '`inventory`, `product_variants`, `inventory_movements`, `restock_notifications`',
  'D1: inventory module key tables',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`audit_logs`, `order_events`, `stock_movements`',
  '`audit_logs`, `order_events`, `inventory_movements`',
  'D1: audit module key tables',
);

patch(
  'references/admin-dashboard-blueprint.md',
  'a `stock_movements` row is written',
  'an `inventory_movements` row is written',
  'D1: refund restock writes the canonical ledger',
);

/* ================================================================== */
/* README.md                                                           */
/* ================================================================== */

patch(
  'README.md',
  '**24 capabilities, 20 industry blueprints',
  '**21 capabilities, 20 industry blueprints',
  'D4: capability count matches the table',
);

patch(
  'README.md',
  '`references/testing-and-quality-assurance.md` (§REFINE)',
  '`references/testing-and-quality-assurance.md` (§13 The REFINE loop)',
  'D10: REFINE loop reference points at a real heading',
);

/* ================================================================== */
/* CHANGELOG.md                                                        */
/* ================================================================== */

patch(
  'CHANGELOG.md',
  'the 30-entity commerce',
  'the 32-entity commerce',
  'D6: entity count matches the DDL',
);

patch(
  'CHANGELOG.md',
  '17 verification chapters, requirement ID format `v5.0.0-<chapter>.<section>.<requirement>`.',
  '17 verification chapters, mapped to the OWASP ASVS 5.0.0 chapter list.',
  'D9: drop an unsupported requirement-ID claim',
);

patch(
  'CHANGELOG.md',
  '— Study → Build → Check → Ready, Clean Room / Deep modes, 320 tools.',
  '— Study → Build → Check → Ready, Clean Room / Deep modes.',
  'D13: drop an unsupported tool-count claim',
);

/* ================================================================== */
/* templates/qa-checklist.md                                           */
/* ================================================================== */

patch(
  'templates/qa-checklist.md',
  '`npx next lint` (or the project\'s linter)',
  '`npx eslint .` (`next lint` was removed in Next.js 16)',
  'D11: next lint is deprecated/removed',
);

/* ================================================================== */

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(18)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} patches applied\n`);
if (bad.length) process.exit(1);
