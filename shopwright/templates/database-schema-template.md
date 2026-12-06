# Database Schema Template

**When to load this:** during Step 6, after the route map and before any query is
written. The filled artifact becomes `docs/database-schema.md` in the project.

**How to fill it:** work through §1–§8. Write the SQL first and describe it second —
the DDL is the schema. Every index must name the query it serves; every constraint
must name the bad state it prevents.

**Definition of done:** every entity has a column spec, every enum is listed, every
index names its query, every RLS-enabled table has its policy inventory filled, and
the migration plan lists file names in order.

The modelling method is in
[references/database-design.md](../references/database-design.md).

---

## 1. Blank form

```markdown
# Database Schema — [Brand name]

**Engine:** PostgreSQL (Supabase) · **Migrations:** `supabase/migrations/*.sql`

## 1. Entity list

| Entity | Purpose | Key relationships | Audit columns |
|---|---|---|---|
| | | | |

**Deliberately not modelled:** [things excluded, and why]

## 2. Enums

```sql
-- 0001_enums.sql
create type [name] as enum ([...]);
```

| Enum | Values | Used by |
|---|---|---|
| | | |

## 3. Table specifications

### [entity_name]

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK | |
| created_at | timestamptz | no | now() | | |
| updated_at | timestamptz | no | now() | trigger | |

**Relationships:** [foreign keys with on-delete behaviour]
**RLS:** enabled · **Policies:** [see §5]

```sql
-- 0003_[entity].sql
create table [entity_name] (
  ...
);
```

## 4. Index inventory

| Index | Columns | Serves this query | Partial? |
|---|---|---|---|
| | | | No |

**Query → index check:** [for each hot query, the index that serves it]

## 5. RLS policy inventory

| Table | anon read | auth read | auth write | staff write | Policy names |
|---|---|---|---|---|---|
| | | | | | |

```sql
-- 0006_rls.sql
create policy "..." on public.[table] for select to anon, authenticated using (...);
```

## 6. Migration plan

| Order | File | Contents | Notes |
|---|---|---|---|
| 1 | `0001_enums.sql` | | |
| 2 | `0002_identity.sql` | | |
| 3 | | | |

**Seed plan:** `supabase/seed.sql` — [what it creates, and that it is idempotent]

## 7. Transactions and invariants

| Workflow | Tables touched | Transaction? | Invariant enforced |
|---|---|---|---|
| | | Yes | |

## 8. Retention and recovery

| Data | Retention | Purge mechanism | Backup requirement |
|---|---|---|---|
| | | | |

**Reconciliation job:** [what it compares, and how often it runs]
```

---

## 2. Worked example fragment — Ateliers Nordschuh

A filled instance, excerpted to show the expected level of detail. The full schema
for an ecommerce build is in `references/database-design.md`.

```markdown
# Database Schema — Ateliers Nordschuh

**Engine:** PostgreSQL on Supabase (current stable) · **Migrations:** `supabase/migrations/*.sql`

## 1. Entity list

| Entity | Purpose | Key relationships | Audit columns |
|---|---|---|---|
| profiles | Customer and staff identity | → auth.users | created_at, updated_at |
| roles / permissions / role_permissions / user_roles | RBAC | user_roles → profiles | granted_at, granted_by |
| categories | Collection tree (Sneakers, Boots, Formal) | self-referencing parent | created_at, updated_at |
| products | A shoe model | → categories | created_at, updated_at, deleted_at |
| product_variants | A colourway × EU size — sellable unit | → products | created_at, updated_at |
| product_images | Media, optionally per variant | → products, product_variants | — |
| inventory | Stock per variant | → product_variants | updated_at |
| inventory_movements | Stock ledger | → product_variants, orders | created_at, actor_id |
| carts / cart_items | Basket | → profiles (nullable) | created_at, updated_at |
| addresses | Shipping addresses | → profiles | created_at |
| orders / order_items | Purchases (snapshotted) | → profiles (nullable) | placed_at, updated_at |
| payments / payment_events | Payment state + history | → orders | created_at, updated_at |
| refunds | Refunds | → payments, orders | created_at, created_by |
| shipments | Fulfilment | → orders | created_at |
| wishlists / wishlist_items | Saved models | → profiles, products | created_at |
| coupons / coupon_redemptions | Discounts | → orders | created_at |
| reviews | Purchaser-only ratings | → products, orders | created_at |
| cms_pages | Content pages | — | created_at, updated_at |
| banners | Hero and promo slots | — | created_at |
| notifications | Customer notifications | → profiles | created_at |
| audit_logs | Admin action history | → profiles | created_at |
| store_settings | Store configuration | — | updated_at, updated_by |

**Deliberately not modelled:** no product bundles, no gift cards, no subscription
plans, no physical store locations. A size chart is content in `cms_pages`, not a
table — it has no lifecycle of its own.

## 2. Enums

```sql
-- 0001_enums.sql
create type product_status   as enum ('draft', 'active', 'archived');
create type variant_status   as enum ('active', 'archived');
create type order_status     as enum ('pending','confirmed','processing','shipped',
                                      'delivered','cancelled','refunded');
create type payment_status   as enum ('initiated','pending','requires_action','authorized',
                                      'captured','failed','cancelled','refunded',
                                      'partially_refunded','disputed');
create type payment_method   as enum ('card','mobile_wallet','bank_transfer','cod');
create type refund_status     as enum ('pending','succeeded','failed');
create type shipment_status   as enum ('pending','ready','in_transit','delivered','returned');
create type inventory_reason  as enum ('restock','sale','return','adjustment',
                                      'cancellation','damage','initial');
create type movement_direction as enum ('in','out');
create type discount_type     as enum ('percentage','fixed_amount','free_shipping');
create type review_status     as enum ('pending','approved','rejected');
```

| Enum | Values | Used by |
|---|---|---|
| product_status | 3 | products |
| variant_status | 2 | product_variants |
| order_status | 7 | orders |
| payment_status | 10 | payments, payment_events |
| payment_method | 4 | payments |
| refund_status | 3 | refunds |
| shipment_status | 5 | shipments |
| inventory_reason | 7 | inventory_movements |
| movement_direction | 2 | inventory_movements |
| discount_type | 3 | coupons |
| review_status | 3 | reviews |

## 3. Table specifications

### product_variants

| Column | Type | Null | Default | Constraints | Notes |
|---|---|---|---|---|---|
| id | uuid | no | gen_random_uuid() | PK | |
| product_id | uuid | no | | FK → products ON DELETE CASCADE | |
| sku | text | no | | UNIQUE | e.g. `AN-BLK-42` |
| title | text | no | | | 'Black / EU 42' |
| option_values | jsonb | no | `'{}'` | | `{"color":"black","size_eu":"42"}` |
| price_amount | bigint | no | | CHECK ≥ 0 | minor units |
| currency | char(3) | no | `'BDT'` | | |
| compare_at_amount | bigint | yes | | CHECK ≥ price_amount | |
| weight_grams | integer | yes | | | |
| status | variant_status | no | `'active'` | | |
| position | integer | no | `0` | | Display order within the model |
| created_at | timestamptz | no | now() | | |
| updated_at | timestamptz | no | now() | trigger | |

**Relationships:** product_id → products (cascade). Optionally referenced by
cart_items, order_items, inventory, inventory_movements.
**RLS:** enabled · **Policies:** `variants_public_read` (join to an active product),
`variants_staff_write`.

```sql
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  sku text not null unique,
  title text not null,
  option_values jsonb not null default '{}'::jsonb,
  price_amount bigint not null,
  currency char(3) not null default 'BDT',
  compare_at_amount bigint,
  weight_grams integer,
  status variant_status not null default 'active',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint variants_price_non_negative check (price_amount >= 0),
  constraint variants_compare_above_price check (
    compare_at_amount is null or compare_at_amount >= price_amount
  )
);
```

## 4. Index inventory

| Index | Columns | Serves this query | Partial? |
|---|---|---|---|
| products_category_active_published_idx | (category_id, published_at desc) | Shop grid filtered by category, newest first | `where status='active'` |
| product_variants_product_id_idx | (product_id) | Load a model's colourways | No |
| inventory_variants_stock_idx | (variant_id) where quantity_on_hand > 0 | "In stock" filter on the size grid | Yes |
| orders_user_placed_idx | (user_id, placed_at desc) | Customer order history | No |
| orders_status_placed_idx | (status, placed_at desc) | Admin order queue by status | No |
| order_items_order_id_idx | (order_id) | Load an order's lines | No |
| payments_provider_ref_idx | (provider, provider_reference) | Webhook → payment lookup | No |
| inventory_movements_variant_idx | (variant_id, created_at desc) | Stock history for a variant | No |
| reviews_product_approved_idx | (product_id) where status='approved' | Approved reviews on the PDP | Yes |
| audit_logs_actor_idx | (actor_id, created_at desc) | "Actions by this staff member" | No |

**Query → index check:**
- Shop grid → `products_category_active_published_idx` ✔
- Size-grid "in stock only" → `inventory_variants_stock_idx` ✔
- Admin order queue filtered by status → `orders_status_placed_idx` ✔
- Webhook lookup → `payments_provider_ref_idx` ✔
- Admin customer order history → `orders_user_placed_idx` ✔

## 5. RLS policy inventory

| Table | anon read | auth read | auth write | staff write | Policy names |
|---|---|---|---|---|---|
| products | active only | active only | ✗ | ✓ | `products_public_read`, `products_staff_write` |
| categories | visible only | visible only | ✗ | ✓ | `categories_public_read`, `categories_staff_write` |
| product_variants | active product's | active product's | ✗ | ✓ | `variants_public_read`, `variants_staff_write` |
| product_images | via product | via product | ✗ | ✓ | `images_public_read`, `images_staff_write` |
| inventory | ✗ | ✗ | ✗ | ✓ | `inventory_staff_only` |
| inventory_movements | ✗ | ✗ | ✗ | ✓ | `inventory_movements_staff_only` |
| carts | own | own | own | ✓ | `carts_owner`, `carts_staff_write` |
| cart_items | own cart's | own cart's | own cart's | ✓ | `cart_items_owner` |
| addresses | ✗ | own | own | ✓ | `addresses_owner`, `addresses_staff_read` |
| orders | ✗ | own | ✗ | ✓ | `orders_owner_read`, `orders_staff_write` |
| order_items | ✗ | own order's | ✗ | ✓ | `order_items_owner_read` |
| payments | ✗ | own order's | ✗ | ✓ | `payments_owner_read` |
| refunds | ✗ | own order's | ✗ | ✓ | `refunds_owner_read` |
| wishlists | ✗ | own | own | ✓ | `wishlists_owner` |
| reviews | approved | approved | own pending | ✓ | `reviews_public_read`, `reviews_owner_insert`, `reviews_staff_moderate` |
| coupons | ✗ | ✗ | ✗ | ✓ | `coupons_staff_only` |
| profiles | ✗ | own | own limited fields | ✓ | `profiles_owner`, `profiles_staff_read` |
| roles / permissions / user_roles | ✗ | ✗ | ✗ | ✓ (roles: owner only) | `roles_staff_read` |
| cms_pages / banners | published | published | ✗ | ✓ | `cms_public_read`, `cms_staff_write` |
| notifications | ✗ | own | own (read flag) | ✓ | `notifications_owner` |
| audit_logs | ✗ | ✗ | ✗ | ✓ (read: admin) | `audit_logs_staff_read` |
| store_settings | ✓ (public keys only) | ✓ | ✗ | ✓ | `store_settings_public_read` |

```sql
-- 0006_rls.sql
create policy "products_public_read" on public.products
for select to anon, authenticated
using (status = 'active' and deleted_at is null);

create policy "products_staff_write" on public.products
for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "orders_owner_read" on public.orders
for select to authenticated
using (user_id = auth.uid() or public.is_staff());

-- No INSERT policy on public.orders: orders are created only by
-- public.place_order(), a security-definer function called from a Server Action.
```

## 6. Migration plan

| Order | File | Contents | Notes |
|---|---|---|---|
| 1 | `0001_enums.sql` | All enums | Additive |
| 2 | `0002_identity.sql` | profiles, roles, permissions, role_permissions, user_roles | |
| 3 | `0003_catalogue.sql` | categories, products, product_variants, product_attributes, product_images | |
| 4 | `0004_inventory.sql` | inventory, inventory_movements | |
| 5 | `0005_cart_and_account.sql` | carts, cart_items, wishlists, wishlist_items, addresses | |
| 6 | `0006_orders.sql` | orders, order_items, payments, payment_events, refunds, shipments | |
| 7 | `0007_content_and_ops.sql` | coupons, coupon_redemptions, reviews, cms_pages, banners, newsletter_subscribers, notifications, audit_logs, store_settings | |
| 8 | `0008_rls.sql` | All policies + `is_staff()` helper | Pinned `search_path` |
| 9 | `0009_indexes.sql` | Performance indexes (kept separate so they can be applied with `concurrently` if needed) | |
| 10 | `0010_triggers.sql` | `set_updated_at`, `handle_new_user` | |

**Seed plan:** `supabase/seed.sql` creates the 8 roles, the full permission list, the
role_permission mappings, and 3 demo products with variants. All inserts use
`on conflict do nothing` with fixed UUIDs, so `supabase db reset` is repeatable.

## 7. Transactions and invariants

| Workflow | Tables touched | Transaction? | Invariant enforced |
|---|---|---|---|
| Add to cart | cart_items, inventory | Yes | quantity ≤ available stock |
| Place order | carts, cart_items, orders, order_items, inventory, inventory_movements, payments | Yes | `total_amount = subtotal − discount + shipping + tax`; stock never negative; idempotency key unique |
| Capture payment | payments, payment_events, orders | Yes | Legal state transition only; one capture per payment |
| Refund | refunds, payments, orders, audit_logs | Yes (provider call outside) | refunded ≤ captured; audit entry written |
| Adjust stock | inventory, inventory_movements, audit_logs | Yes | `quantity_on_hand` = sum of movements |

## 8. Retention and recovery

| Data | Retention | Purge mechanism | Backup requirement |
|---|---|---|---|
| orders, order_items, payments, refunds | 7 years | Never hard-deleted | PITR + nightly export |
| audit_logs | 3 years | Archive to cold storage | Included |
| carts | 30 days | Nightly delete of expired | Not required |
| notifications | 90 days | Nightly delete | Not required |
| products (soft-deleted) | 90 days | Nightly purge if unreferenced | Included |
| customer profiles | Until request | Erasure workflow anonymises PII | Included |

**Reconciliation job (nightly):**
1. Compare `inventory.quantity_on_hand` against the sum of `inventory_movements` per
   variant. Alert on any mismatch.
2. Recompute each open order's `total_amount` from its `order_items` and compare.
   Alert on drift.
3. List payments in `pending` for more than 30 minutes and re-query the provider.
```

---

## 3. Notes

- Keep the schema document and the migrations in sync. The DDL is authoritative; the
  document explains it.
- If a query in the codebase has no index serving it, either add the index or change
  the query. Record which.
- Write the RLS policy inventory **before** writing policies. It forces the decision
  about what each role may do, which is otherwise made implicitly and inconsistently.
