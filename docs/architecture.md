# Architecture

Two artefacts live in this repository, and they are deliberately separate.

```
┌──────────────────────────────────────────────────────────────────────────┐
│  universal-premium-web-architect/          the SKILL (shippable on its own)│
│                                                                          │
│   SKILL.md ─ 13 steps, 378 lines, a routing table                       │
│      │                                                                   │
│      ├─► references/  21 documents, loaded only when their trigger fires │
│      ├─► templates/    7 fill-in-the-blank artefacts                     │
│      ├─► examples/     4 worked examples, four different industries      │
│      └─► scripts/validate-skill.mjs   dependency-free self-check        │
└──────────────────────────────────────────────────────────────────────────┘
            │
            │  "the skill is executed"
            ▼
┌──────────────────────────────────────────────────────────────────────────┐
│  showcase/footwear-store/                the PROOF (a real application)   │
│                                                                          │
│   (storefront)          (admin)                                        │
│   /  /shop              /admin                    shared foundations    │
│   /product/[slug]       /admin/products            db/client.ts          │
│   /cart /checkout       /admin/orders              lib/auth.ts           │
│   /account/*            /admin/inventory           lib/money.ts          │
│                          /admin/customers          lib/cart.ts           │
│   PostgreSQL 19 ── RLS on every table, scoped roles per request          │
│   Tests: rls.test.ts (19) · e2e/smoke.mjs (61)                         │
└──────────────────────────────────────────────────────────────────────────┘
```

## The skill's shape

`SKILL.md` is deliberately short. It contains the workflow, the hard rules, the
known traps and a routing table. Everything else lives in `references/` and is
loaded **only when its trigger fires**. A footwear build reads the footwear
blueprint; a SaaS build reads the SaaS archetype. Neither reads the other.

The routing table in `SKILL.md` names every reference, every template and every
worked example. The validator fails on a document that is not routed from
`SKILL.md` (`refs:orphans`) — an unrouted reference is dead weight, and the
check makes that a build failure rather than a matter of opinion.

## How the showcase is put together

### The database is the security boundary

The application connects as `app_runtime`:

```sql
create role app_runtime login noinherit nobypassrls password '...';
create role app_customer nologin noinherit nobypassrls;
create role app_staff_admin nologin noinherit nobypassrls;
grant app_customer, app_staff_admin to app_runtime;
```

`NOINHERIT` is the important word: `app_runtime` holds no table privilege of
its own. Every request opens a transaction and does:

```sql
begin;
set local role app_customer;
select set_config('app.current_user_id', $1, true);
select set_config('app.current_role', 'customer', true);
-- the request's queries
commit;
```

The database therefore refuses anything the caller is not entitled to. Hiding a
button is not a control; the RLS policy is.

### Two layers of authorization

| Layer | Where | What it does |
|---|---|---|
| Permission check | `requireStaff('orders.write')` | Resolves the caller's role → permission codes, and redirects if the permission is missing. |
| Row-level security | `app.has_permission('orders.write')` inside a policy | The same permission matrix, evaluated by PostgreSQL on every row. |

They read the **same matrix** — the `roles` / `permissions` /
`role_permissions` tables — so the two layers cannot drift apart. The admin
permission screen renders that matrix directly.

### Money

Money is integer minor units everywhere. `lib/money.ts` holds the only
implementation of the arithmetic, and it is unit-tested. Totals are recomputed
on the server at three points — add-to-cart, cart render, checkout — and the
browser never sends a total.

### Surfaces

The storefront and the admin are **separate applications** sharing a data
layer. `src/app/(storefront)/layout.tsx` renders the shop chrome;
`src/app/admin/layout.tsx` renders a dark sidebar and its own navigation. The
admin never appears in the storefront's sitemap, and the storefront never
appears in the admin's chrome.

## The data model

34 tables. The canonical names live in one place —
`references/database-design.md` §1.0 — and the validator checks the other
documents against it.

| Group | Tables |
|---|---|
| Identity | `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`, `sessions`, `password_reset_tokens` |
| Catalogue | `categories`, `products`, `product_variants`, `product_images`, `collections`, `collection_products` |
| Inventory | `inventory`, `inventory_movements` |
| Commerce | `carts`, `cart_items`, `wishlists`, `wishlist_items`, `addresses`, `orders`, `order_items`, `order_events`, `payments`, `payment_events`, `coupons`, `coupon_redemptions` |
| Content | `reviews`, `cms_pages`, `faqs`, `newsletter_subscribers`, `contact_submissions`, `notifications`, `audit_logs` |

## Verification layers

| Layer | Command | Checks |
|---|---|---|
| Package | `node scripts/validate-skill.mjs` | 65 checks: frontmatter, references, anchors, orphans, secrets, placeholders, coverage, vocabulary, obsolete APIs |
| Database | `npm test` | 19 RLS isolation tests against a real PostgreSQL 19 |
| End to end | `npm run test:e2e` | 61 checks: routes, RBAC boundaries, cart, checkout, console hygiene |
| Visual | `node tools/capture.mjs` | 25 matched-viewport pairs against the reference |
