# Database Design

How to turn a classified website into a schema that holds. The method, then the
worked commerce model, then the rules that keep the data honest.

**Stack:** PostgreSQL via Supabase. Migrations are plain SQL in
`supabase/migrations/*.sql`, applied in filename order. RLS policies live with the
tables — see `references/supabase-security-and-architecture.md`.

---

## 1. The method
### 1.0 Canonical vocabulary

Every document in this package uses the **same table names**. When you implement a
project, these are the names to create — do not invent synonyms per document.

| Concept | Canonical table | Notes |
|---|---|---|
| Product | `products` | One row per sellable model |
| Sellable option | `product_variants` | A colour/size combination with its own SKU and price |
| Product media | `product_images` | `variant_id` is nullable for model-level images |
| Taxonomy | `categories`, `collections`, `collection_products` | |
| Stock, current | `inventory` | **One row per variant.** `on_hand`, `reserved`, `reorder_point` |
| Stock, ledger | `inventory_movements` | Immutable; every adjustment writes one row |
| Order header | `orders` | Money in integer minor units |
| Order line | `order_items` | |
| Order timeline | `order_events` | **Created by this file** — see §2 |
| Payment | `payments`, `payment_events` | |
| Customer identity | `profiles`, `user_roles`, `roles`, `permissions`, `role_permissions` | |
| Order event log | `order_events`, `audit_logs` | `audit_logs` is the admin-side ledger |

Two deliberate departures from the wider ecosystem, and why:

- **Stock is one row per variant, not one row per (variant, location).** A single
  stock location is the default because it is what most single-workshop shops
  actually have. If you need multiple locations, add a `locations` table and
  change `inventory` to a composite primary key `(variant_id, location_id)`;
  every other document already reads stock through the `inventory` table, so
  nothing else changes.
- **Variants carry explicit columns, not a JSONB `attributes` blob.**
  `product_variants` has `color_name`, `color_hex`, `size_label` and
  `size_sort`, so sizes can be filtered and ordered in SQL. A JSONB `attributes`
  model is a legitimate alternative for catalogues with many option axes — if you
  use it, say so in the brief and keep the table name `product_variants`.

If a document you are reading disagrees with this table, **this table wins**.


Work in this order. Do not start with `CREATE TABLE`.

1. **List the workflows, not the screens.** "Customer adds a variant to the cart and
   checks out" is a workflow. "Product card" is a screen. Models come from workflows.
2. **Name the nouns.** Each noun that has identity, lifecycle and independent
   existence becomes an entity. Adjectives become columns. Verbs become relationships.
3. **Separate the thing from its version.** A product and its sellable variant are
   different rows when the variant carries price, stock or SKU.
4. **Model money as integers.** Minor units plus a currency code. Never floats.
5. **Model stock as a ledger plus a cached total.** A counter alone cannot explain
   *why* the stock is 3.
6. **Add constraints that make bad states impossible.** A `CHECK` beats a service-layer
   hope.
7. **Index for the queries you actually wrote.** Every index names the query it serves.
8. **Write the migrations.** Never edit an applied migration.

### 1.1 Entities vs components

A model exists because the domain has a lifecycle, not because a screen shows it.
**Do not create a database model for every visual component.** A "hero banner" is a
row in `cms_pages` — one table, reused. A "testimonial" is content,
stored in `cms_pages` or a `reviews`-adjacent content table, not one table per
carousel position.

### 1.2 The commerce entity set

```
Identity      auth.users (provider) → profiles → user_roles → roles → permissions
              role_permissions ; sessions ; password_reset_tokens
Catalogue     categories → products → product_variants → product_images
              collections → collection_products
Inventory     inventory (one row per variant) → inventory_movements
Commerce      carts → cart_items ; wishlists → wishlist_items
              addresses ; orders → order_items → order_events → payments
              payment_events ; coupons → coupon_redemptions
Content       cms_pages ; faqs
Operations    notifications ; audit_logs ; contact_submissions
              newsletter_subscribers ; reviews
```

---

## 2. Core commerce schema
### 2.0 Order events

The order timeline is a first-class table. Several other documents write to it,
so it is created here rather than in each of them.

```sql
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status order_status not null,
  note text,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index order_events_order_idx on public.order_events (order_id, created_at);
```

Every status transition writes one row here and one row in `audit_logs`. The
timeline a customer sees is this table; the timeline an administrator sees is
`audit_logs`.


Real DDL. Adapt names, keep the shape.

### 2.1 Enums

```sql
-- supabase/migrations/0001_enums.sql

create type product_status as enum ('draft', 'active', 'archived');
create type variant_status as enum ('active', 'archived');
create type order_status as enum (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered',
  'cancelled', 'refunded'
);
create type payment_status as enum (
  'initiated', 'pending', 'requires_action', 'authorized', 'captured',
  'failed', 'cancelled', 'refunded', 'partially_refunded', 'disputed'
);
create type payment_method as enum ('card', 'mobile_wallet', 'bank_transfer', 'cod');
create type refund_status as enum ('pending', 'succeeded', 'failed');
create type shipment_status as enum ('pending', 'ready', 'in_transit', 'delivered', 'returned');
create type inventory_reason as enum (
  'restock', 'sale', 'return', 'adjustment', 'cancellation', 'damage', 'initial'
);
create type movement_direction as enum ('in', 'out');
create type discount_type as enum ('percentage', 'fixed_amount', 'free_shipping');
create type review_status as enum ('pending', 'approved', 'rejected');
```

### 2.2 Identity

```sql
-- supabase/migrations/0002_identity.sql

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,            -- 'owner', 'admin', 'product_manager', ...
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

create table permissions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,            -- 'products.write', 'orders.refund'
  resource text not null,
  action text not null,
  description text
);

create table role_permissions (
  role_id uuid not null references roles (id) on delete cascade,
  permission_id uuid not null references permissions (id) on delete cascade,
  primary key (role_id, permission_id)
);

create table user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role_id uuid not null references roles (id) on delete cascade,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role_id)
);

create index user_roles_user_id_idx on user_roles (user_id);
create index role_permissions_role_id_idx on role_permissions (role_id);
```

### 2.3 Catalogue

```sql
-- supabase/migrations/0003_catalogue.sql

create table categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references categories (id) on delete set null,
  slug text not null unique,
  name text not null,
  description text,
  image_url text,
  display_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_not_self_parent check (parent_id is null or parent_id <> id)
);

create index categories_parent_id_idx on categories (parent_id);
create index categories_visible_order_idx on categories (is_visible, display_order);

create table products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references categories (id) on delete set null,
  slug text not null unique,
  name text not null,
  subtitle text,
  description text,
  status product_status not null default 'draft',
  -- Base price in minor units (cents/paisa/taka) + ISO currency.
  base_price_amount bigint not null default 0,
  base_price_currency char(3) not null default 'USD',
  -- Optional promotional price; null means no discount.
  compare_at_amount bigint,
  tax_code text,
  seo_title text,
  seo_description text,
  rating_average numeric(3,2),
  rating_count integer not null default 0,
  is_featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint products_price_non_negative check (base_price_amount >= 0),
  constraint products_compare_at_positive check (compare_at_amount is null or compare_at_amount >= 0),
  constraint products_compare_above_base check (
    compare_at_amount is null or compare_at_amount >= base_price_amount
  )
);

create index products_category_id_idx on products (category_id);
create index products_status_published_idx on products (status, published_at desc);
create index products_featured_idx on products (is_featured) where status = 'active';

-- A sellable variant. Colour / size / weight live here as attributes, and the
-- variant carries its own price and SKU.
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  sku text not null unique,
  title text not null,                -- 'Black / EU 42'
  option_values jsonb not null default '{}'::jsonb,  -- {"color":"black","size":"eu42"}
  price_amount bigint not null,
  currency char(3) not null default 'USD',
  compare_at_amount bigint,
  weight_grams integer,
  status variant_status not null default 'active',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint variants_price_non_negative check (price_amount >= 0)
);

create index product_variants_product_id_idx on product_variants (product_id);

-- Free-form, per-product attributes that are not sellable variants.
create table product_attributes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  name text not null,
  value text not null,
  position integer not null default 0,
  unique (product_id, name)
);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  variant_id uuid references product_variants (id) on delete cascade,
  url text not null,
  alt_text text not null default '',
  width integer,
  height integer,
  position integer not null default 0,
  is_primary boolean not null default false
);

create index product_images_product_id_idx on product_images (product_id, position);
create index product_images_variant_id_idx on product_images (variant_id);
```

> `option_values` is `jsonb` because option *sets* differ per product (a shoe has
> colour + size; a bottle has capacity + finish). The **keys** are constrained by the
> product's option schema; validate them in the service layer with `zod`. Do not let
> arbitrary JSON drive logic without validation.

### 2.4 Inventory

```sql
-- supabase/migrations/0004_inventory.sql

create table inventory (
  variant_id uuid not null references product_variants (id) on delete cascade,
  location text not null default 'default',
  quantity_on_hand integer not null default 0,
  quantity_reserved integer not null default 0,
  reorder_point integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (variant_id, location),
  constraint inventory_non_negative check (quantity_on_hand >= 0),
  constraint inventory_reserved_non_negative check (quantity_reserved >= 0),
  constraint inventory_reserved_not_over check (quantity_reserved <= quantity_on_hand)
);

-- The ledger: every quantity change, with a reason. The cached quantity above
-- must always equal the sum of movements.
create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants (id) on delete cascade,
  location text not null default 'default',
  direction movement_direction not null,
  quantity integer not null,
  reason inventory_reason not null,
  reference_type text,               -- 'order', 'adjustment', 'return'
  reference_id uuid,
  actor_id uuid references auth.users (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  constraint movements_quantity_positive check (quantity > 0)
);

create index inventory_movements_variant_idx on inventory_movements (variant_id, created_at desc);
```

### 2.5 Cart, wishlist, addresses

```sql
-- supabase/migrations/0005_cart_and_account.sql

create table carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  session_id text,
  currency char(3) not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz
);

create index carts_user_id_idx on carts (user_id);
create index carts_session_id_idx on carts (session_id) where session_id is not null;

create table cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts (id) on delete cascade,
  variant_id uuid not null references product_variants (id) on delete cascade,
  quantity integer not null default 1,
  added_price_amount bigint not null,   -- snapshot at add time, for display only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_quantity_positive check (quantity > 0),
  unique (cart_id, variant_id)
);

create table wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table wishlist_items (
  wishlist_id uuid not null references wishlists (id) on delete cascade,
  product_id uuid not null references products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wishlist_id, product_id)
);

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text,                        -- 'Home', 'Office'
  full_name text not null,
  phone text not null,
  line1 text not null,
  line2 text,
  city text not null,
  region text,
  postal_code text,
  country_code char(2) not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index addresses_user_id_idx on addresses (user_id);
```

### 2.6 Orders, payments, shipments

```sql
-- supabase/migrations/0006_orders.sql

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status order_status not null default 'pending',
  currency char(3) not null default 'USD',

  -- Server-computed totals, in minor units.
  subtotal_amount bigint not null default 0,
  discount_amount bigint not null default 0,
  shipping_amount bigint not null default 0,
  tax_amount bigint not null default 0,
  total_amount bigint not null default 0,

  coupon_code text,
  email text not null,
  phone text,
  shipping_address jsonb not null,   -- frozen snapshot at order time
  billing_address jsonb,

  shipping_method text,
  estimated_delivery date,
  notes text,
  idempotency_key text unique,       -- prevents duplicate order creation

  placed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint orders_totals_non_negative check (
    subtotal_amount >= 0 and discount_amount >= 0
    and shipping_amount >= 0 and tax_amount >= 0 and total_amount >= 0
  ),
  constraint orders_total_consistent check (
    total_amount = subtotal_amount - discount_amount + shipping_amount + tax_amount
  )
);

create index orders_user_id_idx on orders (user_id, placed_at desc);
create index orders_status_idx on orders (status, placed_at desc);
create index orders_placed_at_idx on orders (placed_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  variant_id uuid references product_variants (id) on delete set null,
  -- Snapshot of what was sold. Never re-read the product row for display.
  product_name text not null,
  variant_title text,
  sku text,
  quantity integer not null,
  unit_price_amount bigint not null,
  line_total_amount bigint not null,
  image_url text,
  option_values jsonb not null default '{}'::jsonb,
  constraint order_items_quantity_positive check (quantity > 0),
  constraint order_items_line_total check (
    line_total_amount = unit_price_amount * quantity
  )
);

create index order_items_order_id_idx on order_items (order_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  provider text not null,            -- 'stripe', 'bkash', 'cod'
  provider_reference text,
  method payment_method not null,
  status payment_status not null default 'initiated',
  amount bigint not null,
  currency char(3) not null default 'USD',
  idempotency_key text unique,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0)
);

create index payments_order_id_idx on payments (order_id);
create index payments_provider_ref_idx on payments (provider, provider_reference);

-- Status history: every transition, with who or what caused it.
create table payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments (id) on delete cascade,
  from_status payment_status,
  to_status payment_status not null,
  provider_event_id text,            -- webhook event id, for replay protection
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments (id) on delete cascade,
  order_id uuid not null references orders (id) on delete cascade,
  amount bigint not null,
  currency char(3) not null default 'USD',
  status refund_status not null default 'pending',
  reason text,
  provider_reference text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint refunds_amount_positive check (amount > 0)
);

create table shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders (id) on delete cascade,
  carrier text,
  tracking_number text,
  status shipment_status not null default 'pending',
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create index shipments_order_id_idx on shipments (order_id);
```

### 2.7 Marketing, content, operations

```sql
-- supabase/migrations/0007_content_and_ops.sql

create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type discount_type not null,
  discount_value bigint not null,    -- percent (0-100) or minor units
  minimum_order_amount bigint,
  maximum_discount_amount bigint,
  starts_at timestamptz not null,
  ends_at timestamptz,
  usage_limit integer,
  usage_count integer not null default 0,
  per_user_limit integer,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint coupons_value_positive check (discount_value > 0),
  constraint coupons_window check (ends_at is null or ends_at > starts_at)
);

create table coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references coupons (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  order_id uuid references orders (id) on delete set null,
  amount bigint not null,
  created_at timestamptz not null default now()
);

create index coupon_redemptions_coupon_idx on coupon_redemptions (coupon_id);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  order_id uuid references orders (id) on delete set null,
  rating smallint not null,
  title text,
  body text,
  status review_status not null default 'pending',
  is_verified_purchase boolean not null default false,
  created_at timestamptz not null default now(),
  constraint reviews_rating_range check (rating between 1 and 5),
  constraint reviews_one_per_order_item unique (product_id, user_id, order_id)
);

create index reviews_product_id_idx on reviews (product_id) where status = 'approved';

create table cms_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  body jsonb not null default '{}'::jsonb,
  meta_title text,
  meta_description text,
  is_published boolean not null default false,
  published_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  image_url text not null,
  link_url text,
  position text not null,             -- 'home_hero', 'home_promo_1'
  display_order integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index notifications_user_id_idx on notifications (user_id, is_read, created_at desc);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text,
  action text not null,               -- 'order.refund', 'product.update'
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  result text not null default 'success',   -- 'success' | 'failure'
  ip_address inet,
  created_at timestamptz not null default now()
);

create index audit_logs_actor_idx on audit_logs (actor_id, created_at desc);
create index audit_logs_entity_idx on audit_logs (entity_type, entity_id, created_at desc);

create table store_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
```

---

## 3. Modelling patterns

### 3.1 Product vs variant

Split when the variant carries **price, stock, SKU, or its own images**. A t-shirt with
three colours and five sizes is one product with fifteen variants. A book has one
variant. A configurable sofa may have one variant with an options table instead.

**Rule:** if a thing can be bought and shipped separately, it is a variant row.

### 3.2 Money

```sql
-- Correct: integer minor units + ISO 4217 currency
price_amount bigint not null,
currency     char(3) not null default 'USD',
```

```sql
-- Wrong: floats accumulate error. 0.1 + 0.2 !== 0.3.
price numeric(10,2)
```

Store the currency on every monetary row. Do not assume one currency per site — a
marketplace with sellers in three countries will have three.

**Never** store a formatted string (`"৳990.00"`). Format at the edge.

### 3.3 Inventory as a ledger plus a cached total

`inventory_movements` is the source of truth; `inventory.quantity_on_hand` is a cache
for fast reads. Invariant:

```
inventory.quantity_on_hand = SUM(movements.direction * movements.quantity)
```

Recompute and compare during reconciliation. A cached counter alone cannot answer
"why is this 3?" — which is exactly the question support asks.

### 3.4 Soft delete

Use `deleted_at timestamptz` for entities where history matters (products, orders,
profiles). **All reads must filter `where deleted_at is null`.** Wrap it in a
repository helper so no query forgets.

Hard delete is fine for: cart items, wishlist items, sessions, notifications.

### 3.5 Snapshots vs references

`order_items` duplicates `product_name`, `sku`, `unit_price_amount`, `image_url` and
`option_values`. This is deliberate: **an order is a historical record**. If the
product is renamed, repriced or deleted, the order must still show what was bought
and what was paid. Never render an order by joining back to `products`.

### 3.6 Slugs

```sql
slug text not null unique
```

ASCII, lowercase, hyphenated, stable. Generate a URL-safe slug; on collision append a
short suffix. Never put non-ASCII characters in a slug — it produces unreadable URLs
and breaks analytics. Store the display name separately in `name`.

### 3.7 JSONB, used carefully

`jsonb` is for genuinely open-ended, non-queried attributes: CMS block payloads, option
values, address snapshots, audit metadata.

Rules:
- Every JSONB column needs a **schema** — validate with `zod` at the service layer.
- If you need to query or sort by a JSONB field, it is a column, not JSONB.
- Index with `gin` only for containment queries you actually run.

```sql
create index products_option_values_gin on products using gin (option_values jsonb_path_ops);
```

### 3.8 Timestamps

- `created_at timestamptz not null default now()` on everything.
- `updated_at` maintained by a trigger:

```sql
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger products_set_updated_at before update on products
  for each row execute function set_updated_at();
```

- Store UTC. Convert at the edges.

### 3.9 Multi-tenancy

If the site has multiple sellers or workspaces, add a tenant column to every owned
table and include it in every RLS policy and every unique constraint.

```sql
alter table products add column tenant_id uuid not null references tenants (id);
create unique index products_tenant_slug_key on products (tenant_id, slug);
```

Never rely on the application layer to scope queries — RLS must scope them too.

---

## 4. Indexing rules

| Rule | Detail |
|---|---|
| Index the columns you sort/filter by | Composite index column order follows the query: `where` columns first (equality), then the sort column |
| Every index names its query | Put the query in a comment next to the index |
| Partial indexes for status filters | `create index ... on products (published_at desc) where status = 'active'` is smaller and faster than a full index |
| Do not index low-cardinality columns alone | A boolean or `status` with 6 values alone rarely helps |
| Do not over-index | Each index costs write throughput and storage |
| Uniqueness needs an index | `unique` creates it — free |
| Covering index for hot reads | `include (name, price_amount)` lets an index-only scan answer the query |

**Composite index example:**

```sql
-- Query: active products in a category, newest first
create index products_category_active_published_idx
  on products (category_id, published_at desc)
  where status = 'active';
```

**Pagination:** for large tables use a keyset cursor rather than `OFFSET`.

```sql
-- Keyset: stable and fast, no skipped/duplicated rows
select * from products
where status = 'active' and (published_at, id) < (:last_published_at, :last_id)
order by published_at desc, id desc
limit 24;
```

---

## 5. Constraints that prevent bad data

| Constraint | Prevents |
|---|---|
| `check (quantity > 0)` | Zero/negative order lines |
| `check (base_price_amount >= 0)` | Negative prices |
| `check (total_amount = subtotal - discount + shipping + tax)` | Arithmetic drift between stored totals |
| `unique (variant_id, location)` | Two inventory rows for the same variant+location |
| `check (quantity_reserved <= quantity_on_hand)` | Over-reservation |
| `unique (provider, provider_event_id)` | Replaying a webhook |
| `unique (provider_reference)` on payments | Double-charging the same provider intent |
| `unique (order_id, variant_id)` on cart items | Duplicate cart lines |
| `check (rating between 1 and 5)` | Invalid ratings |
| `foreign key ... on delete cascade` on order_items | Orphaned order lines |
| `unique (product_id, user_id, order_id)` on reviews | Duplicate reviews of the same purchase |

A `CHECK` constraint is the last line of defence. Even with a perfect service layer,
race conditions and manual SQL fixes will eventually violate a business rule — a
constraint will refuse the write instead of corrupting the data.

---

## 6. Migrations

### 6.1 Workflow

```
supabase/migrations/
  0001_enums.sql
  0002_identity.sql
  0003_catalogue.sql
  ...
```

1. Create the file with a numeric prefix and a descriptive name.
2. Write it so it applies cleanly to an empty database **and** to a populated one.
3. Apply locally: `supabase db reset` (rebuilds from scratch, replays every
   migration, reloads seeds).
4. Apply to remote: `supabase db push` (or apply via CI before deploy).
5. **Never edit an applied migration.** Add a new one.

### 6.2 Rules

- **One concern per migration.** Enums together, tables together, indexes separately.
- **Make it idempotent where cheap:** `create table if not exists`, `drop ... if exists`
  before `create` for views and functions.
- **Additive changes only** in production:
  - Adding a column: add nullable or with a default, backfill in a second migration,
    then enforce `not null`.
  - Renaming: add the new column, dual-write, backfill, switch reads, drop the old.
  - Dropping: stop writing, stop reading, then drop in a later release.
- **Never run a destructive migration in the same deploy as the code that stops using
  the column.** Deploy the code first, then the migration.
- **Seeds are separate** from migrations (`supabase/seed.sql`). Seeds must be
  re-runnable.

```sql
-- 0009_add_coupons.sql
alter table coupons add column if not exists first_order_only boolean not null default false;

update coupons set first_order_only = true where id in (
  select id from coupons where code like 'WELCOME%'
);

alter table coupons alter column first_order_only set not null;
```

### 6.3 Rollback

Prefer a **forward fix** to a down migration. Rolling back a migration that dropped a
column loses data permanently. Down migrations are acceptable in local development
only, and even then the seed + `db reset` path is usually faster.

---

## 7. Transactions

Wrap multi-statement writes in a single transaction. Checkout is the canonical case:

```ts
// src/server/services/checkout.ts
export async function placeOrder(input: PlaceOrderInput, idempotencyKey: string) {
  return db.transaction(async (tx) => {
    // 1. Idempotency: if this key already produced an order, return it.
    const existing = await tx
      .from('orders')
      .select('*')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    if (existing) return existing;

    // 2. Re-read stock with a row lock so two buyers cannot oversell.
    const variants = await tx.rpc('lock_inventory_for_checkout', {
      p_variant_ids: input.variantIds,
    });

    // 3. Recompute every total from the database, never from the client.
    const priced = await priceCart(tx, input.items);

    // 4. Create the order.
    const { data: order } = await tx
      .from('orders')
      .insert({
        idempotency_key: idempotencyKey,
        subtotal_amount: priced.subtotal,
        discount_amount: priced.discount,
        shipping_amount: priced.shipping,
        tax_amount: priced.tax,
        total_amount: priced.total,
        ...input,
      })
      .select()
      .single();

    // 5. Write order items and decrement stock.
    await tx.from('order_items').insert(priced.lines);
    await tx.rpc('apply_inventory_movements', {
      p_order_id: order.id,
      p_movements: priced.movements,
    });

    return order;
  });
}
```

**The critical property:** every number in that order came from the database. If the
browser sent `total: 1`, it is ignored entirely.

### 7.1 Deadlocks

- Keep transactions short and always acquire locks in a **consistent order** (sort
  variant IDs before locking).
- Retry on serialization failure with exponential backoff.
- Never make an external HTTP call (payment API, email) inside a transaction — hold
  the lock while waiting on the network.

---

## 8. Retention, backup, recovery

| Data | Policy |
|---|---|
| Orders, payments, refunds | Keep for the statutory period (often 5–10 years). Never hard-delete. |
| Audit logs | Keep 1–3 years, then archive to cold storage. |
| Sessions / carts | Expire after 30 days; hard-delete expired rows nightly. |
| Notifications | Delete after 90 days. |
| Product soft-deletes | Purge hard after 90 days if no order references the product. |
| Customer data | Support export and deletion requests (right to erasure). Soft-delete the profile, anonymise PII in historical rows. |

**Backups:** enable point-in-time recovery on the managed database. The recovery
objective is stated, not hoped for: RPO (how much data you can lose) and RTO (how
long
restoration takes). Test a restore — an untested backup is not a backup.

**Reconciliation job (run nightly):** compare `inventory.quantity_on_hand` against the
sum of `inventory_movements`, and compare `orders.total_amount` against the sum of
`order_items.line_total_amount` plus shipping and tax. Log and alert on any
mismatch. This is how you catch silent drift before a customer does.

Related: `references/backend-architecture.md` (service layer, transactions),
`references/supabase-security-and-architecture.md` (RLS, migrations, backups),
`references/payment-integration.md` (payment tables), `references/admin-dashboard-blueprint.md`
(audit log usage), `templates/database-schema-template.md` (the schema document artifact).

---

## 9. Rules that only surface when you actually run it

These four rules cost real debugging time during a five-application acceptance run.
Each one fails with an error message that points somewhere other than the cause, so
they are written down here rather than left to be rediscovered.

### 9.1 The creation order is tables → helper functions → policies

PostgreSQL validates the body of a `LANGUAGE sql` function when the function is
created. A function that reads a table therefore cannot exist before that table, and
a policy that calls a function cannot be created before that function. The only
order that works is:

1. `CREATE TABLE` — every table the helpers will read
2. `CREATE FUNCTION` — the helpers, in the `app` schema
3. `CREATE POLICY` — the policies that call them
4. `GRANT` — the table privileges

The failures name a relation or a function that does not exist, and in both cases the
name is correct: only the order is wrong.

### 9.2 `INSERT … RETURNING` is evaluated against the SELECT policies too

An `INSERT ... RETURNING id` needs **two** things:

- the `INSERT` privilege, and an `INSERT` policy whose `WITH CHECK` passes, and
- the `SELECT` privilege on the returned column, and a `SELECT` policy that can see
  the row.

Fail them separately and you get two different errors:

| Missing | Error |
|---|---|
| `INSERT` privilege | `permission denied for table "x"` |
| `SELECT` privilege | `permission denied for table "x"` (the same message) |
| `SELECT` policy | `new row violates row-level security policy for table "x"` |

The third one is the trap. A public role that may insert a contact form but may not
read the inbox is refused the new row's id. The obvious fix — granting the public
role `SELECT` on the table — reopens exactly the leak the policy prevented.

**The pattern that works** is a single-use token carried on the row:

```sql
-- the row carries the token
ALTER TABLE contact_messages
  ADD COLUMN submission_token text NOT NULL DEFAULT '';

-- the request publishes it as app.session_key; only that row is readable
CREATE POLICY contact_public_read ON contact_messages
  FOR SELECT TO app_anon
  USING (submission_token = nullif(current_setting('app.session_key', true), ''));

-- the insert must carry the same token
CREATE POLICY contact_public_insert ON contact_messages
  FOR INSERT TO app_anon
  WITH CHECK (submission_token = nullif(current_setting('app.session_key', true), ''));
```

The application generates a random token per request, writes it on the row and
publishes it as the session key. The public role can insert a row and read back
exactly that row. Every other row stays invisible — the read returns nothing rather
than an error.

### 9.3 Not every role may write the row it logically owns

A buyer completing a checkout must not decrement `inventory` directly. If the public
role holds `UPDATE` on inventory, it can reserve stock for an unpublished listing.

Keep the privilege narrow and put the write in a `SECURITY DEFINER` function that
takes the row lock, checks the condition and returns a sentinel when it cannot
proceed:

```sql
CREATE OR REPLACE FUNCTION app.reserve_stock(p_listing_id uuid, p_quantity int)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE v_available int;
BEGIN
  SELECT on_hand - reserved INTO v_available
    FROM inventory WHERE listing_id = p_listing_id FOR UPDATE;
  IF v_available IS NULL OR v_available < p_quantity THEN RETURN -1; END IF;
  UPDATE inventory SET reserved = reserved + p_quantity WHERE listing_id = p_listing_id;
  RETURN v_available - p_quantity;
END $$;
```

The caller treats `-1` as "not enough stock" and refuses the order. The function
owner bypasses RLS, so the row lock and the check **are** the boundary — which is
why the function has to be written defensively and granted `EXECUTE` narrowly.

### 9.4 The privilege/policy split is worth stating in the schema document

Coarse privilege plus fine policy is the intended shape, and it is easy to invert by
accident:

| Mechanism | Question it answers |
|---|---|
| Table privilege | "May this role ask at all?" |
| Row policy | "Which rows may it see, and which may it write?" |
| `SECURITY DEFINER` function | "Which platform operation may it trigger?" |

Record all three in the schema document. A review that sees only the policies cannot
tell whether a role can reach the table at all.

### 9.5 Roles are cluster-wide, so namespace them per application

Roles are not per-database. Two applications that both want an `app_anon` role
collide on the second `CREATE ROLE`, and the second application then silently
assumes the first one's policies. Prefix every role with the application's namespace
— `saas_anon`, `rest_anon`, `mk_anon` — and keep the table grants per-database, which
PostgreSQL already does for you.

### 9.6 A missing grant only fails at the request, not at the migration

PostgreSQL does not check a `GRANT` against the queries that will use it. A role that
never receives a privilege on a table is a perfectly valid schema — right up until a
route reads that table under that role and the request returns 500.

The classic instance is the session row. A request handler identifies the caller by
reading the row that holds the session, under the **runtime** role. If that role has no
`SELECT` on the table, every authenticated page fails, while the service-layer tests
still pass — those run as the owner, not as the role the request runs as.

```sql
-- The runtime role must be able to read the row that identifies the caller.
-- The row policy is what limits it to that caller's own row.
GRANT SELECT ON customers TO app_anon;

CREATE POLICY customers_self ON customers
  FOR SELECT USING (id = app.current_customer_id());
```

Two rules follow.

1. **Audit each role's reachable table set, not only its policies.** A policy on a table
   the role cannot reach is dead code; a table the role can reach with no policy is
   open. Read `information_schema.role_table_grants` for every role and walk the routes
   that use it. Note that a table granted only at column level is absent from that view,
   so a role can look unable to reach a table it can in fact read some columns of.
2. **Test at the HTTP boundary.** A suite that calls the service layer as the owner
   cannot see a missing grant. A suite that drives the route as the role it runs as can.

### 9.7 A role that may not read a table gets a narrow read function

Sometimes the correct privilege is "none", and the role still needs to see part of the
table's content. A seller must see its own order lines; an order row also carries the
buyer's identity and the total across every maker, so granting the seller `SELECT` on
`orders` leaks both.

Do not grant the privilege and lean on a policy. Write a function that returns exactly
the columns the role may see, and let `SECURITY DEFINER` do the privileged read:

```sql
CREATE OR REPLACE FUNCTION app.seller_order_lines()
RETURNS TABLE (
  id               uuid,
  listing_id       uuid,
  title_snapshot   text,
  unit_price_cents int,
  quantity         int,
  commission_cents int,
  order_reference  text,
  order_status     text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
  SELECT oi.id, oi.listing_id, oi.title_snapshot, oi.unit_price_cents,
         oi.quantity, oi.commission_cents, o.reference, o.status
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
   WHERE oi.seller_id = app.current_seller_id()
   ORDER BY o.created_at DESC
$$;

REVOKE ALL ON FUNCTION app.seller_order_lines() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.seller_order_lines() TO app_seller, app_staff;
```

The role holds no privilege on `orders` at all. The function *is* the boundary, so it
has to be written defensively: `search_path` is pinned, `EXECUTE` is revoked from
`PUBLIC` and granted only to the roles that need it, and the function filters by the
caller's own identity rather than by anything the client supplied.
