# Ecommerce Blueprint — Storefront Build Specification

You are building a transactional storefront. This document is the executable spec for the public site, the catalog engine, the cart, checkout, order capture, and the customer account area.

Read it after `references/industry-archetypes.md` has produced a classification. Pair it with `references/admin-dashboard-blueprint.md` for the operator surface, `references/database-design.md` for schema and RLS, `references/authentication-and-rbac.md` for sessions and roles, `references/payment-integration.md` for the gateway contract, `references/design-system-playbook.md` for tokens, and `references/seo-and-content.md` for structured data.

**Non-negotiable:** every number the customer sees about money comes from the server. Browser-supplied prices, discounts, shipping, and tax are inputs to be verified, never facts to be trusted.

---

## 0. Scope, Routes, and Conventions

### 0.1 Route table

| Group | Route | File |
|---|---|---|
| Public | `/` | `app/(storefront)/page.tsx` |
| Public | `/shop` | `app/(storefront)/shop/page.tsx` |
| Public | `/shop/all` | `app/(storefront)/shop/all/page.tsx` |
| Public | `/shop/[category]` | `app/(storefront)/shop/[category]/page.tsx` |
| Public | `/shop/[category]/[subcategory]` | `app/(storefront)/shop/[category]/[subcategory]/page.tsx` |
| Public | `/products/[slug]` | `app/(storefront)/products/[slug]/page.tsx` |
| Public | `/search` | `app/(storefront)/search/page.tsx` |
| Public | `/about` | `app/(storefront)/about/page.tsx` |
| Public | `/contact` | `app/(storefront)/contact/page.tsx` |
| Public | `/faq` | `app/(storefront)/faq/page.tsx` |
| Public | `/policies/shipping` | `app/(storefront)/policies/shipping/page.tsx` |
| Public | `/policies/returns` | `app/(storefront)/policies/returns/page.tsx` |
| Public | `/privacy` | `app/(storefront)/privacy/page.tsx` |
| Public | `/terms` | `app/(storefront)/terms/page.tsx` |
| Public | `/blog` and `/blog/[slug]` | `app/(storefront)/blog/...` |
| Private | `/cart` | `app/(cart)/cart/page.tsx` |
| Private | `/checkout` | `app/(cart)/checkout/page.tsx` |
| Private | `/checkout/confirmation/[orderNumber]` | `app/(cart)/checkout/confirmation/[orderNumber]/page.tsx` |
| Private | `/account/orders` | `app/(account)/account/orders/page.tsx` |
| Private | `/account/orders/[orderNumber]` | `app/(account)/account/orders/[orderNumber]/page.tsx` |
| Private | `/account/wishlist` | `app/(account)/account/wishlist/page.tsx` |
| Private | `/account/profile` | `app/(account)/account/profile/page.tsx` |
| Private | `/account/addresses` | `app/(account)/account/addresses/page.tsx` |
| Private | `/account/reviews` | `app/(account)/account/reviews/page.tsx` |
| Public (auth) | `/login`, `/register`, `/forgot-password`, `/reset-password` | `app/(auth)/...` |

Admin lives under a **separate route group with its own layout**: `app/(admin)/admin/...` — see `references/admin-dashboard-blueprint.md`.

### 0.2 Render strategy vocabulary

| Strategy | When to use |
|---|---|
| **Server component** | Content that depends on the URL and the database, with no client interactivity: PDP, listing, static pages, policy pages |
| **Server component + client island** | Page shell is a server component; an interactive leaf (`'use client'`) handles state: filters, gallery, add-to-cart, quantity stepper, checkout form |
| **Route handler** | Non-HTML responses: `sitemap.xml`, `robots.txt`, webhooks, JSON product feed, image/upload endpoints, health check |

### 0.3 Data access

- Server Components read through a **server-only** Supabase client (`@supabase/ssr` server client) with the user's session attached, so RLS applies to reads.
- Server Actions use the same server client; never a service-role client for user-initiated reads.
- Service-role access is restricted to a small set of internal jobs (webhook fulfillment, stock reconciliation) and lives in `src/lib/supabase/admin.ts` with a comment explaining each usage.

### 0.4 Dependency rule

Install dependencies **without version literals** and let the package manager resolve the current stable release; then commit the lockfile and pin the resolved versions exactly (in `package.json` via exact versions / `overrides` / `resolutions`). Verify every API you call against the official documentation for the version actually installed — Supabase SSR client creation, Next.js App Router caching and `use cache`/revalidation semantics, Tailwind CSS v4 `@theme` token syntax, shadcn/ui component APIs, `motion` variants, the payment provider's checkout/webhook contracts.

---

## 1. Page Inventory — 28 Pages

Legend — **Render**: SC = server component, SC+CI = server component + client island, RH = route handler.

### 1.1 Master table

| # | Page | Route | Purpose | Key components | Data requirements | Auth | Render |
|---|---|---|---|---|---|---|---|
| 1 | Homepage | `/` | Convert a first-time visitor and expose key collections | Announcement bar, Hero, Featured products, New arrivals rail, Best sellers rail, Editorial banner, Category grid, Value props, Newsletter signup, Footer | Featured/new/bestseller variant lists, category tree, CMS content blocks | Public | SC+CI (carousel/newsletter islands) |
| 2 | Shop (landing) | `/shop` | Orient the visitor to browse options before a grid | Shop header, Category tiles, Subcategory list, Featured collections, Filter teaser | Category tree with counts, collection list | Public | SC |
| 3 | All products | `/shop/all` | Complete browsable catalog with full filtering | Filter panel, Sort select, Active filter chips, Product grid, Pagination, Result count, Empty state | Paginated variant list, facet counts, sort options | Public | SC+CI (filter/sort islands) |
| 4 | Category | `/shop/[category]` | Products in one top-level category | Category hero, Subcategory tiles, Filter panel, Product grid, Pagination | Category record, child categories, filtered list | Public | SC+CI |
| 5 | Subcategory | `/shop/[category]/[subcategory]` | Products in one subcategory | Subcategory hero, Filter panel, Product grid, Pagination, Breadcrumb | Subcategory record, filtered list, facet counts | Public | SC+CI |
| 6 | Product detail | `/products/[slug]` | Convert interest into a purchase | Gallery, Title/price, Variant selectors, Size guide link, Quantity, Add to cart, Wishlist, Accordion (details/shipping/care), Reviews summary + list, Related products, Sticky mobile buy bar | Product, variants, variant images, options, inventory, reviews aggregate, related rules, size chart link | Public | SC+CI (gallery, selectors, cart, wishlist, review form) |
| 7 | Search results | `/search` | Find products by keyword | Search input, Active query chip, Filter panel, Product grid, Pagination, "no results" suggestion | Server-side search results, facet counts, query metadata | Public | SC+CI |
| 8 | Cart | `/cart` | Review and adjust the basket before checkout | Line items, Line item image/variant/price, Quantity stepper, Remove, Coupon form, Totals panel, Proceed to checkout, Empty state, Cross-sell | Server-recomputed cart, line items, totals, applied coupon | Guest (session) or user | SC+CI (quantity, coupon, remove) |
| 9 | Checkout | `/checkout` | Collect fulfillment and payment details and place the order | Contact, Shipping address, Shipping method, Payment method, Order review, Order summary, Place order, Trust markers | Cart, addresses, shipping rates, tax estimate, payment intent/client secret | Guest (session) or user | SC+CI (multi-step form) |
| 10 | Order confirmation | `/checkout/confirmation/[orderNumber]` | Confirm success and set expectations | Success panel, Order number, Summary, Items, Totals, Delivery estimate, Payment status, Next steps, Support link, Order detail link | Order, items, events | User (or guest via order token) | SC |
| 11 | Order tracking | `/track` | Let a guest find an order by number + email | Order lookup form, Status timeline, Carrier status, Items, Address | Order by number + email match, order events, shipment | Public (rate-limited) | SC+CI (lookup form) |
| 12 | Login | `/login` | Authenticate an existing customer | Email + password form, Show/hide password, Remember me, Forgot password link, OAuth buttons (if enabled), Error summary | Supabase auth sign-in, redirect to `next` param | Public | SC+CI |
| 13 | Registration | `/register` | Create a customer account | Email, password, confirm password, name, terms checkbox, Strength meter, Error summary, OAuth buttons | Supabase auth sign-up, profile creation, email verification notice | Public | SC+CI |
| 14 | Password recovery | `/forgot-password` | Start a password reset | Email form, Generic success message, Resend with cooldown | Supabase auth reset request | Public | SC+CI |
| 15 | Customer dashboard | `/account` | Account home and quick actions | Account header, Recent orders, Saved items count, Address summary, Loyalty tier, Support shortcuts | Customer profile, order count, wishlist count, tier | User | SC |
| 16 | Order history | `/account/orders` | List and filter past orders | Order table/card list, Status filter, Date filter, Pagination, Order rows, Return button | Paginated orders for the current user | User | SC+CI (filter) |
| 17 | Wishlist | `/account/wishlist` | Save products for later | Wishlist grid, Move to cart, Remove, Price/availability state, Empty state, Share list | Wishlist items joined to current variants and inventory | User | SC+CI |
| 18 | Customer profile | `/account/profile` | Manage personal details and preferences | Name, email (read-only + change flow), phone, avatar upload, communication toggles, marketing consent, danger zone | Customer profile, preferences, avatar storage path | User | SC+CI |
| 19 | Address management | `/account/addresses` | Store and manage shipping addresses | Address list, Add/edit form (inline validation), Default selector, Delete with confirm, Country-dependent fields | Customer addresses | User | SC+CI |
| 20 | Reviews & ratings | `/account/reviews` | Manage the customer's own reviews | My reviews list, Pending/Published tabs, Write/edit review form, Rating input, Image upload, Delete review | Customer's reviews joined to products | User | SC+CI |
| 21 | About | `/about` | Build brand credibility | Hero, Story sections, Values, Timeline, Team, Factory/process, Awards, CTA | CMS page content | Public | SC |
| 22 | Contact | `/contact` | Provide a route to a human | Contact form (name, email, topic, message), Branch locations, Hours, Map embed, Support links, FAQ teaser | CMS page, form submission | Public | SC+CI (form) |
| 23 | FAQ | `/faq` | Answer recurring questions and reduce support load | Category grouping, Search/filter of questions, Accordion items, Contact CTA | CMS FAQ items | Public | SC+CI (filter/accordion) |
| 24 | Shipping policy | `/policies/shipping` | Set delivery expectations | Shipping zones, Rates, Processing times, Carrier info, International/returns note, Restricted destinations | CMS page + shipping rate reference | Public | SC |
| 25 | Returns & refunds policy | `/policies/returns` | State the return and refund rules | Return window, Condition requirements, Exclusions, Refund timing, Exceptions, Start-a-return link, Warranty note | CMS page + policy configuration | Public | SC |
| 26 | Privacy policy | `/privacy` | Disclose data handling | Collected data, Use, Sharing/processors, Retention, Cookies, Rights, Contact/DPO, Last updated | CMS page + generated date | Public | SC |
| 27 | Terms & conditions | `/terms` | Set the legal contract | Parties, Use of site, Orders, Pricing/payment, Returns, Liability, Governing law, Amendments | CMS page | Public | SC |
| 28 | Blog | `/blog` (+ `/blog/[slug]`) | Editorial content that supports discovery and SEO | Featured post, Category filter, Article grid, Pagination, Article page (hero, body, author, share, related), Newsletter CTA | Published articles, categories, authors | Public | SC |

### 1.2 Deep detail for the flow-critical pages

#### 1.2.1 Product detail (`/products/[slug]`)

Render as a server component; fetch the product by slug, then pass serializable props to client islands.

```ts
// src/app/(storefront)/products/[slug]/page.tsx
import { createClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { ProductGallery } from '@/components/product/gallery';
import { VariantPicker } from '@/components/product/variant-picker';
import { AddToCartPanel } from '@/components/product/add-to-cart';
import { ProductReviews } from '@/components/product/reviews';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createClient();

  const { data: product } = await supabase
    .from('products')
    .select(
      `id, slug, title, description, care_instructions, product_type,
       category_id, seo, rating_average, rating_count,
       variants (
         id, sku, title, price_amount, compare_at_amount, currency,
         attributes, position, image_id,
         variant_images ( id, url, alt_text, position )
       )`
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (!product) notFound();

  return (
    <main>
      <ProductGallery images={product.variants.flatMap((v) => v.variant_images ?? [])} />
      <div>
        <h1>{product.title}</h1>
        <VariantPicker product={product} />          {/* 'use client' */}
        <AddToCartPanel product={product} />          {/* 'use client' */}
        <ProductReviews productId={product.id} />     {/* 'use client' */}
      </div>
    </main>
  );
}
```

Rules:

- The variant price rendered on the page is the **current** price from the database. The client sends only `variantId` + `quantity` when adding to cart.
- If `variants.length > 1`, the page **must** render a variant selector; the Add-to-cart button stays disabled until a variant is chosen.
- If the product has options (size/color/weight), the option label and value map to exactly one variant. Resolve the variant by attribute match on the server as well — never trust a client-composed variant id.
- Stock state per variant is read live (`inventory.on_hand - reserved`), never cached in a static page. Mark the route dynamic or use per-request revalidation.
- The price shown must match the price charged. If a stale client price differs from the server price at add-to-cart time, the server price wins and the client re-renders from the returned value.

#### 1.2.2 Cart (`/cart`)

- The cart is server-derived on every request: `cart_items` joined to `product_variants` joined to `inventory`.
- Totals are computed in one shared server function used by the cart page, the cart drawer, the checkout page, and the order creation action. One implementation, four callers.

```ts
// src/lib/commerce/cart.ts
export type CartTotals = {
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  taxTotal: number;
  grandTotal: number;
  currency: string;
};

/** A cart may only contain variants in one currency; mixed carts are rejected upstream. */
function currencyOf(lines: CartLine[]): string {
  const currencies = new Set(lines.map((l) => l.currency));
  if (currencies.size > 1) throw new Error('mixed_currency_cart');
  return currencies.values().next().value ?? 'USD';
}

export async function computeCartTotals(
  supabase: SupabaseClient,
  cartId: string,
): Promise<{ lines: CartLine[]; totals: CartTotals }> {
  const { data: items } = await supabase
    .from('cart_items')
    .select(
      `id, quantity, unit_price_snapshot,
       variant:variants (
         id, sku, title, price_amount, compare_at_amount, currency,
         product:products ( id, slug, title ),
         image:variant_images ( url, alt_text )
       )`
    )
    .eq('cart_id', cartId)
    .order('id');

  const lines = (items ?? []).map((i) => ({
    cartItemId: i.id,
    variantId: i.variant!.id,
    slug: i.variant!.product.slug,
    title: i.variant!.product.title,
    variantTitle: i.variant!.title,
    sku: i.variant!.sku,
    image: i.variant!.image?.url ?? null,
    unitPrice: i.variant!.price_amount, // server truth, not the snapshot
    currency: i.variant!.currency,
    quantity: i.quantity,
    lineTotal: i.variant!.price_amount * i.quantity,
  }));

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const discountTotal = await resolveDiscounts(supabase, cartId, subtotal);
  const shippingTotal = await resolveShipping(supabase, cartId, subtotal - discountTotal);
  const taxTotal = await resolveTax(supabase, cartId, subtotal - discountTotal, shippingTotal);

  return {
    lines,
    totals: {
      subtotal,
      discountTotal,
      shippingTotal,
      taxTotal,
      grandTotal: subtotal - discountTotal + shippingTotal + taxTotal,
      currency: currencyOf(lines),
    },
  };
}
```

All money values are stored as **integer minor units** (cents) in Postgres `bigint`/`integer` columns. Never floats. Format only at render time with `Intl.NumberFormat`.

#### 1.2.3 Checkout (`/checkout`)

A single page with a client island that manages steps, but all validation happens server-side on submit.

| Step | Fields | Server validation |
|---|---|---|
| 1 Contact | email, marketing consent | email format, consent boolean |
| 2 Shipping | full name, phone, address lines, city, region, postal code, country | country-dependent required set, postal format per country, address ownership (saved address id must belong to the user) |
| 3 Delivery | shipping method id | method must be enabled for the destination zone and the cart's weight/subtotal band |
| 4 Payment | payment method | provider client token; never card data on your server |
| 5 Review | — | server recomputes totals, then creates the order |

```ts
// src/lib/commerce/validation.ts
import { z } from 'zod';

export const checkoutSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(6).max(24),
  shippingAddress: z.object({
    name: z.string().min(2).max(120),
    line1: z.string().min(3).max(200),
    line2: z.string().max(200).optional().or(z.literal('')),
    city: z.string().min(1).max(120),
    region: z.string().max(120).optional().or(z.literal('')),
    postalCode: z.string().min(2).max(20),
    country: z.string().length(2),
  }),
  shippingMethodId: z.string().uuid(),
  addressId: z.string().uuid().optional(),
  marketingOptIn: z.boolean().default(false),
});
```

#### 1.2.4 Order confirmation (`/checkout/confirmation/[orderNumber]`)

- Rendered from the database order, not from the payment response.
- Reachable only by the owning customer, or by a guest holding the order access token issued at checkout. Otherwise redirect to `/login?next=...`.
- Includes: order number, summary of items, payment status, fulfillment status, delivery estimate, next steps, support link.
- Sets `noindex` and must not be reachable by guessing order numbers (order numbers are non-sequential random strings; access still requires a session or token).

#### 1.2.5 Order tracking (`/track`)

- Public page, form takes **order number + email** (or order number + phone). The server verifies the pair matches before returning any data, and rate-limits attempts.
- Returns: status timeline from `order_events`, current carrier status, item list, delivery address (masked), and a support link.
- Never leaks whether an order number exists on its own — the error message is identical for "no match" and "wrong email".

### 1.3 Page-level rules

| Rule | Applies to |
|---|---|
| `robots: noindex, nofollow` + auth guard | All `/account/*` and `/checkout/*` pages |
| Breadcrumb JSON-LD + visible breadcrumb | All catalog and PDP routes |
| Canonical URL | Every indexable page |
| Open Graph + Twitter card metadata | Homepage, category, PDP, blog, article |
| `generateMetadata` with title template | Every route |
| Loading UI | Every filtered list route (`loading.tsx` with skeletons) |
| Error boundary | Every route segment (`error.tsx` with a retry action) |
| Not-found page | All route groups |
| Sitemap | Homepage, categories, subcategories, products, blog posts, static pages (`app/sitemap.ts`) |
| `robots.txt` | Disallow `/account`, `/checkout`, `/admin`, `/api`, `/cart` (`app/robots.ts`) |

---

## 2. Product and Variant Model

### 2.1 Relationship

```
category ──< subcategory ──< product ──< product_option_value
                                      │
                                      ├──< variant ──< variant_image
                                      │        │
                                      │        └──< inventory_level (per location)
                                      │        └──< cart_item / order_item
                                      ├──< collection_item
                                      ├──< review
                                      └──< product_media (shared/editorial)
```

### 2.2 Definitions

- **Product** — the sellable concept: "Aero Runner 3". Owns title, slug, description, care instructions, category, brand, product type, SEO fields, rating aggregates, publish status.
- **Product option** — a named dimension: `Size`, `Color`, `Width`, `Volume`. Defined per product with a list of allowed values.
- **Variant** — the specific sellable SKU: a concrete combination of option values ("Aero Runner 3 / Onyx / EU 42"). Owns `sku`, `price_amount`, `compare_at_amount`, `currency`, `weight_grams`, `attributes` (jsonb map of option name → value), `position` (sort order), and the availability link to stock.
- **Variant image** — media bound to a variant. Product-level images are attached to the first/default variant so the gallery always has content.
- **Inventory level** — stock for a variant at a location. `on_hand`, `reserved`, `available` is a generated column.

### 2.3 DDL

```sql
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete set null,
  slug text not null unique,
  name text not null,
  description text,
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete restrict,
  slug text not null unique,
  title text not null,
  subtitle text,
  description text,
  care_instructions text,
  product_type text not null default 'generic',
  brand text,
  attributes jsonb not null default '{}'::jsonb,   -- non-variant attributes (e.g. material, weight)
  seo jsonb not null default '{}'::jsonb,
  rating_average numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  status text not null default 'draft' check (status in ('draft','active','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,              -- 'Size' | 'Color' | 'Weight' | ...
  position integer not null default 0,
  unique (product_id, name)
);

create table public.product_option_values (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.product_options (id) on delete cascade,
  value text not null,             -- 'EU 42' | 'Onyx'
  position integer not null default 0,
  unique (option_id, value)
);

create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  title text not null,             -- 'Onyx / EU 42'
  price_amount bigint not null check (price_amount >= 0),
  compare_at_amount bigint check (compare_at_amount >= 0),
  currency char(3) not null default 'USD',
  weight_grams integer not null default 0,
  attributes jsonb not null default '{}'::jsonb,  -- {"Color":"Onyx","Size":"EU 42"}
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.variant_images (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants (id) on delete cascade,
  url text not null,
  alt_text text,
  width integer,
  height integer,
  position integer not null default 0,
  unique (variant_id, position)
);

-- Canonical stock model (see references/database-design.md §1.0).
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
create index product_variants_attributes_idx on public.product_variants using gin (attributes);
```

### 2.4 Option resolution

```ts
// src/lib/commerce/variants.ts
export function variantKey(attributes: Record<string, string>): string {
  return Object.keys(attributes)
    .sort()
    .map((k) => `${k}:${attributes[k]}`)
    .join('|');
}

export function resolveVariant(
  variants: { id: string; attributes: Record<string, string>; is_active: boolean }[],
  selection: Record<string, string>,
): string | null {
  const match = variants.find(
    (v) =>
      v.is_active &&
      Object.entries(selection).every(([k, val]) => v.attributes[k] === val),
  );
  return match?.id ?? null;
}
```

### 2.5 Availability drives from inventory

Availability is never a boolean column on the variant. It is derived:

```sql
create or replace view public.variant_availability as
select
  v.id as variant_id,
  v.product_id,
  coalesce(sum(i.on_hand - i.reserved), 0)::bigint as available,
  (coalesce(sum(i.on_hand - i.reserved), 0) > 0) as in_stock,
  coalesce(sum(i.on_hand), 0)::bigint as on_hand
from public.product_variants v
left join public.inventory i on i.variant_id = v.id
where v.is_active;
```

Rules:

- `available = Σ(on_hand − reserved)` across locations.
- `in_stock = available > 0`.
- A variant with `available <= 0` is **out of stock**: it cannot be added to cart, cannot be bought, and shows a waitlist/back-in-stock option.
- Price is a property of the variant, not of the option value. To vary price by option, create separate variants with different `price_amount` and keep `attributes` consistent.

---

## 3. Catalog Mechanics

### 3.1 Listing and filtering

Filter values come from the **current result set**, not from a static list. Facet counts must be computed by the same query that returns the rows.

```sql
-- Facet counts for a category, excluding the facet being counted.
select
  v.attributes ->> 'Color' as value,
  count(*) as product_count
from public.variants v
join public.products p on p.id = v.product_id
join public.variant_availability va on va.variant_id = v.id
where p.category_id = $1
  and p.status = 'published'
  and va.in_stock
  and (v.attributes ->> 'Size') = any ($2::text[])   -- other active facets
group by 1
order by count(*) desc;
```

Supported facet sources:

| Facet | Source column | Notes |
|---|---|---|
| Category | `products.category_id` + subtree | Include descendants via a recursive CTE |
| Price | `variants.price_amount` | Min/max ranges; use the same range predicate as the list query |
| Brand | `products.brand` | Only if multi-brand |
| Color | `variants.attributes->>'Color'` | |
| Size | `variants.attributes->>'Size'` | Sort by the size order table, not alphabetically |
| Rating | `products.rating_average` | Threshold |
| Availability | `variant_availability.in_stock` | |
| Attributes | `products.attributes->>'<key>'` | Material, features, etc. |

### 3.2 Query parameter contract

All catalog state lives in the URL so it is shareable, bookmarkable, and server-rendered.

| Param | Format | Example |
|---|---|---|
| `q` | string | `q=linen%20shirt` |
| `category` | slug | `category=apparel` |
| `subcategory` | slug | `subcategory=shirts` |
| `facet.color` | repeatable | `facet.color=Onyx&facet.color=White` |
| `facet.size` | repeatable | `facet.size=EU42` |
| `facet.brand` | repeatable | `facet.brand=Nord` |
| `price.min` / `price.max` | integer minor units | `price.min=5000` |
| `rating` | integer 1–5 | `rating=4` |
| `in_stock` | `1` | `in_stock=1` |
| `sort` | enum | `sort=newest`, `sort=price-asc`, `sort=price-desc`, `sort=popular`, `sort=rating` |
| `page` | integer ≥ 1 | `page=2` |
| `per_page` | integer, clamped to [12, 60] | `per_page=24` |

Rules:

- Unknown params are ignored, not fatal.
- Invalid enum values fall back to `sort=newest` and `page=1`.
- `page` beyond the last page returns an empty grid with a "no products" state, not a 404.
- Filters are applied with `;`-safe array parameters, not string-concatenated SQL. Use the Supabase query builder's `.in()` with a typed array.
- Any filter change resets `page` to 1.

### 3.3 Sorting

| Sort key | Order |
|---|---|
| `newest` | `products.published_at desc` |
| `price-asc` | `variants.price_amount asc` (use the minimum active variant price as the product's sort price) |
| `price-desc` | descending |
| `popular` | `products.sales_score desc` (denormalized, maintained by a job) |
| `rating` | `products.rating_average desc, rating_count desc` |
| `title` | `products.title asc` |

Products with multiple variants must sort by a **representative price** (the minimum price among active, in-stock variants). Compute it in a view so the grid, the sort control, and the count all agree.

### 3.4 Pagination

- Offset pagination is acceptable up to ~5,000 rows; use keyset pagination for large catalogs. Default: `per_page=24`, `page=1`.
- Render numbered pagination for ≤ 7 pages, an ellipsis window otherwise, plus a "Load more" client island that appends the next page and updates the URL with `replaceState` so the URL always reflects the visible set.

### 3.5 Search

Server-side only. Never expose a raw search to a third-party browser API.

```ts
// src/lib/commerce/search.ts
export type SearchParams = {
  q: string;
  page: number;
  perPage: number;
  sort: SortKey;
  filters: FilterState;
};

export async function searchProducts(sp: SupabaseClient, params: SearchParams) {
  const term = params.q.trim();
  if (!term) return { items: [], total: 0, facets: emptyFacets() };

  const { data, count } = await sp
    .from('product_search')
    .select('id, slug, title, price_min, rating_average, image_url', { count: 'exact' })
    .textSearch('search_vector', term, { type: 'websearch', config: 'english' })
    .order(sortColumn(params.sort))
    .range((params.page - 1) * params.perPage, params.page * params.perPage - 1);

  return { items: data ?? [], total: count ?? 0, facets: await buildFacets(sp, params) };
}
```

```sql
create table public.product_search (
  id uuid primary key references public.products (id) on delete cascade,
  slug text not null,
  title text not null,
  price_min bigint not null,
  rating_average numeric(3,2) not null default 0,
  image_url text,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(subtitle, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(description, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(brand, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(attributes::text, '')), 'C')
  ) stored
);

create index product_search_vector_idx on public.product_search using gin (search_vector);
```

Keep `product_search` in sync with a trigger on `products`/`variants`, or rebuild it in a scheduled job if the catalog is large.

### 3.6 Merchandising rails

| Rail | Rule | Query |
|---|---|---|
| New arrivals | Latest `published_at` among in-stock, published products | `order by p.published_at desc limit 8` |
| Best sellers | Rank by units sold in the last 30 days | `product_sales_30d` materialized view |
| Featured | Manual, curated | `collections` where `type = 'featured'` |
| Related products | Same category, exclude self, fall back to same subcategory, then to same collection | `category_id = $1 and id <> $2` |
| Complete the look | Manual pairing | `collections` where `type = 'complete_the_look'` |
| On sale | `compare_at_amount > price_amount` | computed |

Each rail renders from a server query and a client island only for carousel mechanics.

---

## 4. Interactive Commerce Surfaces — Server-Authoritative Rules

> **Never trust browser totals.** Price, discount, shipping, tax, and availability are recomputed on the server from database state at every mutation and every read. The browser sends intent (`variantId`, `quantity`, `couponCode`), never amounts.

### 4.1 Add to cart

```ts
'use server';

export async function addToCart(input: {
  variantId: string;
  quantity: number;
}): Promise<{ ok: boolean; cartId?: string; error?: string; cart?: CartView }> {
  const parsed = z
    .object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(20) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid request.' };

  const supabase = await createServerClientWithSession();
  const { data: variant } = await supabase
    .from('variants')
    .select('id, price_amount, is_active, product:products ( id, slug, status )')
    .eq('id', parsed.data.variantId)
    .maybeSingle();

  if (!variant || !variant.is_active || variant.product.status !== 'published') {
    return { ok: false, error: 'This item is no longer available.' };
  }

  const { data: availability } = await supabase
    .from('variant_availability')
    .select('available')
    .eq('variant_id', variant.id)
    .maybeSingle();

  if (!availability || availability.available < parsed.data.quantity) {
    return { ok: false, error: 'Not enough stock for the selected option.' };
  }

  const cart = await getOrCreateCart(supabase);
  await upsertCartItem(supabase, cart.id, variant.id, parsed.data.quantity);
  const cartView = await getCartView(supabase, cart.id);
  return { ok: true, cartId: cart.id, cart: cartView };
}
```

Rules:

- Max quantity per line: 20 (configurable). A request above it is clamped and reported.
- Add-to-cart is **upsert**: adding the same variant again increments the existing line rather than creating a duplicate.
- If the product requires options, the client must have sent a resolved variant id; the server re-verifies that the variant belongs to a published product. A variant id from a different product is rejected.
- The response returns the recomputed cart so the drawer and page render identical numbers.

### 4.2 Cart drawer vs. cart page

| Surface | When | Implementation |
|---|---|---|
| Drawer | Desktop, on PDP/category pages | Client island reading a shared cart context; opens on add-to-cart; fetches `/api/cart` for the latest totals |
| Cart page | `/cart`, plus mobile | Full server component; also the canonical totals surface |

Both consume the **same** `getCartView()` server function, so totals can never diverge. The drawer is a convenience, not a second source of truth.

### 4.3 Quantity controls

- `+` / `−` and a numeric input with `inputMode="numeric"`.
- Typing a quantity larger than available stock clamps to available stock and shows a notice.
- Quantity `0` removes the line (with an undo affordance in the drawer, not a destructive confirmation dialog).
- All changes go through a Server Action that recomputes totals and returns the new cart view.

### 4.4 Quick view

- Client island opening a modal with the product's gallery, price, variant picker, and add-to-cart.
- Loads the variant list from the PDP payload when available; otherwise from `/api/products/[slug]/quick-view`.
- Quick view never bypasses the server-authoritative add-to-cart path. The modal has its own form state but submits to the same action.

### 4.5 Wishlist

- Requires authentication. When an anonymous user toggles, redirect to login with a `next` return path and replay the toggle after sign-in.
- Storage: `wishlist_items (user_id, variant_id, created_at)` with a unique constraint.
- The wishlist page shows current price and stock (not the price at the time of saving).
- "Move to cart" performs a normal add-to-cart flow with server-side stock validation.

### 4.6 Reviews and ratings

- Only customers who purchased the product may review it. Check `order_items` for a delivered order containing that variant.
- One review per customer per order item; unique constraint on `(order_item_id, user_id)`.
- Rating is an integer 1–5; the aggregate on `products` is recomputed by trigger or job.
- New reviews enter `pending` status; publish after moderation (admin module 7.9).
- Display: average, count, histogram (5→1), paginated list with the current user's review pinned to the top, "verified purchase" badge, review filters by rating, review form with title/body/rating/image upload.
- Review images go to Supabase Storage in a review-scoped bucket path; validate MIME and size server-side.

### 4.7 Discount coupons

```ts
export type CouponCheck = {
  valid: boolean;
  code?: string;
  discountTotal: number;
  reason?: string;
};

export async function validateCoupon(
  supabase: SupabaseClient,
  code: string,
  subtotal: number,
  userId: string | null,
): Promise<CouponCheck> {
  const { data: coupon } = await supabase
    .from('coupons')
    .select('*')
    .eq('code', code.trim().toUpperCase())
    .maybeSingle();

  if (!coupon || not coupon.is_active) return { valid: false, discountTotal: 0, reason: 'invalid' };
  if (coupon.starts_at && new Date(coupon.starts_at) > new Date()) return { valid: false, discountTotal: 0, reason: 'not_started' };
  if (coupon.ends_at && new Date(coupon.ends_at) < new Date()) return { valid: false, discountTotal: 0, reason: 'expired' };
  if (coupon.min_subtotal != null && subtotal < coupon.min_subtotal) return { valid: false, discountTotal: 0, reason: 'min_subtotal' };
  if (coupon.usage_limit != null && coupon.times_used >= coupon.usage_limit) return { valid: false, discountTotal: 0, reason: 'usage_limit' };

  const used = await countUserUsage(supabase, coupon.id, userId);
  if (coupon.per_user_limit != null && used >= coupon.per_user_limit) {
    return { valid: false, discountTotal: 0, reason: 'per_user_limit' };
  }

  const discountTotal = computeDiscount(coupon, subtotal);
  return { valid: true, code: coupon.code, discountTotal };
}
```

Coupon model and rules:

```sql
create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  type text not null check (type in ('percentage','fixed_amount','free_shipping')),
  value bigint not null default 0,          -- percent (0-100) or minor units
  min_subtotal bigint,
  max_discount bigint,
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer,
  per_user_limit integer,
  times_used integer not null default 0,
  applies_to jsonb not null default '{}'::jsonb,  -- {"categoryIds":[...],"variantIds":[...]}
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cart_coupons (
  cart_id uuid not null references public.carts (id) on delete cascade,
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  primary key (cart_id, coupon_id)
);

create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  discount_total bigint not null,
  redeemed_at timestamptz not null default now()
);
```

- One coupon per cart. Stacking is an explicit configuration, not an accident.
- `free_shipping` sets `shippingTotal = 0` rather than subtracting from goods.
- Percentage discounts never exceed `subtotal` and respect `max_discount`.
- The coupon is re-validated at checkout — a coupon that expired between add-to-cart and checkout is dropped, and the customer is told.
- Coupon application is rate-limited to prevent code enumeration.

---

## 5. Cart and Checkout Flow

### 5.1 End-to-end sequence

```
1. PDP                → user selects variant, submits addToCart(variantId, qty)
2. Cart (drawer/page)→ server recomputes totals, user may apply coupon
3. Checkout step 1    → contact email (+ marketing consent)
4. Checkout step 2    → shipping address (saved or new)
5. Checkout step 3    → shipping method (server: zone + weight band + subtotal band)
6. Checkout step 4    → payment (provider-hosted element; no card data on the server)
7. Checkout step 5    → review → Place order
8. Order creation     → transaction: lock stock → create order + items → decrement stock
                        → create coupon redemption → create order_event
                        → attach idempotency key
9. Payment            → redirect/confirm with provider; webhook confirms capture
10. Confirmation      → rendered from the order row
11. Fulfillment        → admin ships → order_event + tracking number + email
```

### 5.2 Cart persistence

| Situation | Cart identity |
|---|---|
| Anonymous visitor | `carts.id` stored in an httpOnly cookie, plus a `cart_token` column |
| Signed-in user | `carts.user_id` set on first authenticated mutation; on sign-in, merge the anonymous cart into the user cart |
| Guest checkout | Allowed; the order stores `email` and the guest order lookup uses number + email |

Merge on sign-in: sum quantities per variant, clamp to available stock, keep the older cart row, delete the anonymous cart row.

### 5.3 Shipping and tax

```sql
create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  countries char(2)[] not null,
  is_active boolean not null default true
);

create table public.shipping_methods (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.shipping_zones (id) on delete cascade,
  code text not null,
  name text not null,
  price_amount bigint not null default 0,
  free_over_amount bigint,
  min_weight_grams integer,
  max_weight_grams integer,
  min_subtotal bigint,
  max_subtotal bigint,
  estimated_days_min integer not null default 1,
  estimated_days_max integer not null default 5,
  is_active boolean not null default true
);
```

- The shipping method list sent to the client is produced by the server from the destination country, cart weight, and subtotal. The client submits only a method id; the server re-checks that the method is valid for the current cart and destination.
- Tax: compute server-side from the destination region and the taxability of each item. Store the resolved rate or tax amount on the order line so historical orders never change when rates change.
- Digital goods skip shipping and tax rules as configured per variant.

### 5.4 Order creation and idempotency

```ts
export async function placeOrder(input: {
  checkout: z.infer<typeof checkoutSchema>;
  idempotencyKey: string;
}): Promise<{ ok: boolean; orderNumber?: string; error?: string }> {
  const supabase = await createServerClientWithSession();
  const cart = await getCart(supabase);
  if (!cart || cart.lines.length === 0) return { ok: false, error: 'Cart is empty.' };

  // 1. Idempotency: an existing order for this key short-circuits.
  const { data: existing } = await supabase
    .from('orders')
    .select('order_number')
    .eq('idempotency_key', input.idempotencyKey)
    .maybeSingle();
  if (existing) return { ok: true, orderNumber: existing.order_number };

  // 2. Re-validate everything server-side.
  const { lines, totals } = await computeCartTotals(supabase, cart.id);
  const address = await resolveShippingAddress(supabase, input.checkout);
  const shipping = await resolveShippingMethod(supabase, cart.id, address.country, totals.subtotal);
  const finalTotals = await computeTotalsWithShipping(supabase, cart, lines, shipping);

  // 3. Create the order and reserve stock in one transaction.
  const { data: order, error } = await supabase.rpc('create_order_with_items', {
    p_cart_id: cart.id,
    p_email: input.checkout.email,
    p_address: address,
    p_shipping_method_id: shipping.id,
    p_totals: finalTotals,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error || !order) return { ok: false, error: 'Could not place the order.' };

  return { ok: true, orderNumber: order.order_number };
}
```

```sql
create or replace function public.create_order_with_items(
  p_cart_id uuid,
  p_email text,
  p_address jsonb,
  p_shipping_method_id uuid,
  p_totals jsonb,
  p_idempotency_key text
) returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_item record;
  v_available bigint;
begin
  if exists (select 1 from public.orders where idempotency_key = p_idempotency_key) then
    select * into v_order from public.orders where idempotency_key = p_idempotency_key;
    return v_order;
  end if;

  insert into public.orders (
    order_number, user_id, email, status, payment_status, fulfillment_status,
    subtotal, discount_total, shipping_total, tax_total, grand_total, currency,
    shipping_address, shipping_method_id, idempotency_key
  ) values (
    'ORD-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 10)),
    auth.uid(), p_email, 'pending_payment', 'pending', 'unfulfilled',
    (p_totals->>'subtotal')::bigint,
    (p_totals->>'discountTotal')::bigint,
    (p_totals->>'shippingTotal')::bigint,
    (p_totals->>'taxTotal')::bigint,
    (p_totals->>'grandTotal')::bigint,
    coalesce(p_totals->>'currency', 'USD'),
    p_address, p_shipping_method_id, p_idempotency_key
  ) returning * into v_order;

  for v_item in
    select ci.variant_id, ci.quantity, v.price_amount, v.title, v.sku
    from public.cart_items ci
    join public.variants v on v.id = ci.variant_id
    where ci.cart_id = p_cart_id
  loop
    -- Lock the inventory row, then verify availability.
    select coalesce(sum(on_hand - reserved), 0) into v_available
    from public.inventory
    where variant_id = v_item.variant_id
    for update;

    if v_available < v_item.quantity then
      raise exception 'insufficient_stock:%', v_item.variant_id;
    end if;

    insert into public.order_items (
      order_id, variant_id, product_id, sku, title, unit_price, quantity, total
    )
    select v_order.id, v_item.variant_id, p.id, v_item.sku, v_item.title,
           v_item.price_amount, v_item.quantity, v_item.price_amount * v_item.quantity
    from public.variants v join public.products p on p.id = v.product_id
    where v.id = v_item.variant_id;

    update public.inventory
    set reserved = reserved + v_item.quantity, updated_at = now()
    where variant_id = v_item.variant_id;
  end loop;

  delete from public.cart_items where cart_id = p_cart_id;

  insert into public.order_events (order_id, status, note)
  values (v_order.id, 'pending_payment', 'Order created');

  return v_order;
end;
$$;
```

Idempotency rules:

- The key is generated **client-side once per checkout session** (a UUID stored in component state or session storage) and sent with the place-order call.
- The `orders.idempotency_key` column has a unique index; a duplicate insert raises a conflict that the function pre-checks.
- Retrying the same key returns the same order number. A new key with the same cart would create a second order — so also guard on "cart not empty" and clear the cart inside the same transaction (as above).
- The webhook that captures payment is also idempotent: it records the provider event id in a `processed_webhook_events` table with a unique constraint and returns early on replay.

### 5.5 Payment confirmation

- Follow `references/payment-integration.md`. The provider's webhook — not the browser redirect — is the source of truth for `payment_status`.
- The browser redirect to `/checkout/confirmation/[orderNumber]` may show `pending_payment`; the page polls or refetches and updates when the webhook lands.
- Webhook handling must: verify the signature, ignore replayed event ids, find the order by the provider's order reference, and transition `payment_status` from `pending` to `paid` (or `failed`), writing an `order_events` row and sending the confirmation email.

### 5.6 Order tracking states

Order states are owned by `references/admin-dashboard-blueprint.md` (Section 3). The storefront renders them as a timeline:

| Payment status | Fulfillment status | Customer-facing label | Customer action |
|---|---|---|---|
| `pending` | `unfulfilled` | Awaiting payment | Retry payment |
| `paid` | `unfulfilled` | Payment received, preparing | — |
| `paid` | `processing` | Being prepared | — |
| `paid` | `shipped` | Shipped | Track carrier |
| `paid` | `delivered` | Delivered | Return / rate |
| `failed` | `unfulfilled` | Payment failed | Retry payment |
| `refunded` | any | Refunded | — |
| `partially_refunded` | any | Partially refunded | — |
| `cancelled` | `unfulfilled` | Cancelled | — |

---

## 6. Industry Parameterization

Implement **only** the rows relevant to the classified industry. The columns are the variables you swap per category.

| Industry | Required product attributes | Required variants | Filters / facets | Checkout fields | Extra pages |
|---|---|---|---|---|---|
| Shoes | Size (EU/UK/US/cm), colourway, width, material, upper/sole, weight, gender collection, fit | Colorway × Size | Size, colour, width, material, price, in-stock | Standard + shoe size is on the line item | Size guide, conversion chart, care guide, fit notes |
| Clothing | Size (alpha/numeric), colour, fit (slim/regular/relaxed), fabric, care, model measurements | Colour × Size | Size, colour, fit, fabric, price | Standard | Size chart, fit guide, fabric/care page |
| Electronics | Specs (CPU, storage, screen, connectivity), brand, model, warranty months, condition, compatibility, bundle contents | Option sets (storage, colour, connectivity) | Brand, specs, price, rating, warranty | Standard + optional gift message | Specs table, comparison, warranty/support page, downloads |
| Cosmetics | Shade, size (ml/g), skin/finish, ingredients (INCI), expiry, cruelty-free, vegan, concentration | Shade × Size | Shade, finish, size, price, in-stock | Standard + age-verification flag where required | Ingredient glossary, how-to, batch/expiry info |
| Food | Net weight, pack format, ingredients, allergens, nutrition, expiry/best-before, organic, veg/non-veg | Pack size / format | Allergen, dietary, flavour, price, weight band | Standard + delivery window, cold-chain | Allergen guide, sourcing, recipes, subscriptions |
| Furniture | Dimensions (W×D×H), material, finish, assembly required, assembly instructions, room, weight capacity, colour | Size × Finish × Material | Material, colour, room, price, assembly | Standard + heavy-item shipping surcharge, delivery slot | Dimensions guide, assembly instructions, room planner |
| Accessories | Material, dimensions, capacity, colour, closure, compatible devices, weight | Colour × Size | Material, colour, price | Standard | Size guide, care, compatibility list |
| Grocery | Unit, net qty, per-unit price, expiry, origin, organic, dietary, subscription-eligible | Unit / pack | Unit, dietary, expiry, price per unit, subscription | Standard + delivery slot, substitution preference | Product finder, subscription management, weekly deals |
| Sports | Size, activity type, sport, level, weight class, gender, equipment type | Size × Colour | Size, activity, sport, price, level | Standard | Size guide, activity guides, team/club info |
| Digital | License type, delivery method (instant/email/download), activation seats, file format, version, support window | License tier / seat count | License, format, price | **No shipping address**; email + license key delivery | Download portal, EULA, license FAQ |
| Accessories / watches | Strap size, case size, lug width | Strap × Case | Size, material, price | Standard | Sizing guide, care, warranty |
| Kids / toys | Age range, safety certification, material, piece count, batteries | Size / variant set | Age, certification, price | Standard + adult-signature note where required | Age guide, safety certifications |

Rules:

- Attributes that vary per product live in `products.attributes` (jsonb) or `product_option_values`; attributes that select a different SKU live in `variants.attributes`.
- A facet is shown only if at least one published product in the current result set has a non-empty value for it. Never render an empty facet group.
- The `digital` row is the only one that removes the shipping address — implement it by making the address step conditional on `shipping_method = 'none'` for digital-only carts.
- Industry-specific checkout fields are added to `checkoutSchema` in `src/lib/commerce/validation.ts` and to the order record, not to a parallel checkout.

---

## 7. Customer Account Area

All account routes sit in `app/(account)/account` with `layout.tsx` enforcing the session and rendering `robots: { index: false, follow: false }`. See `references/authentication-and-rbac.md` for session handling and `references/database-design.md` for RLS on `profiles`, `addresses`, `orders`, `wishlist_items`.

### 7.1 Profile

| Field | Storage | Notes |
|---|---|---|
| Full name | `profiles.full_name` | Update via Server Action with `zod` validation |
| Email | `auth.users.email` | Read-only here; change requires a re-verification flow that updates `auth.users` and `profiles.email` in step |
| Phone | `profiles.phone` | E.164-normalized on save |
| Avatar | Supabase Storage `avatars/{user_id}/...` | Signed upload URL from a Route Handler; validate MIME + size |
| Marketing consent | `profiles.marketing_opt_in` | Separate transactional-email consent |
| Locale / currency | `profiles.locale`, `profiles.currency` | Affects formatting only |
| Password change | Supabase auth | Route: `/account/security`; requires current password + new password |
| Active sessions | `auth.sessions` | List and sign out other sessions |

### 7.2 Addresses

```sql
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text,
  recipient_name text not null,
  line1 text not null,
  line2 text,
  city text not null,
  region text,
  postal_code text not null,
  country char(2) not null,
  phone text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index addresses_one_default_idx
  on public.addresses (user_id) where is_default;
```

- Only one default per user (partial unique index above).
- Deleting an address that is referenced by a past order is allowed — the order keeps its own immutable `shipping_address` snapshot.
- Country selection changes which fields are required (server-side validation, not just UI).

### 7.3 Order history

- Paginated, filterable by status and date range.
- Each row shows order number, date, item thumbnails, total, and status badge.
- Detail view shows items, totals, addresses, payment status, fulfillment timeline, and an invoice/download link if implemented.
- Actions available to the customer: track, contact support, request a return (if within policy window), download invoice, cancel (only if `pending_payment` and no capture yet), leave a review for a delivered item.

### 7.4 Wishlist

- Grid of saved variants with current price, availability, and a "move to cart" action.
- "Move all in-stock to cart" applies normal stock rules and reports which items were skipped.
- Removing the last item shows a helpful empty state with links to top categories.

### 7.5 Reviews

- Tabs: awaiting review (purchased, not reviewed), published, under moderation.
- Edit a published review (creates an edit revision, re-enters moderation if policy requires).
- Delete a review — soft delete with `deleted_at` so moderation history stays auditable.

### 7.6 Account deletion and data request

Provide a self-service flow that meets the privacy obligations described in `references/seo-and-content.md` and the privacy policy page:

| Request | Behavior |
|---|---|
| Export data | Generate a machine-readable archive (JSON/CSV) of profile, orders, addresses, reviews, wishlist; deliver via a short-lived signed download link; log the request |
| Delete account | Two-step: request → confirm with a re-authentication step → anonymize or delete PII → cancel unpaid orders → release reserved stock → revoke sessions → record an audit row |
| Legal retention | Keep order records for the statutory period, with PII anonymized where the law allows; document the retention periods in the privacy policy |

---

## 8. Admin, Payments, and SEO — Pointers and Requirements

### 8.1 Admin

The storefront depends on admin modules for catalog, inventory, orders, customers, coupons, reviews, and CMS. Build them per `references/admin-dashboard-blueprint.md`:

| Storefront need | Admin module |
|---|---|
| Manage products, variants, prices | 7.2 Product management |
| Category tree and ordering | 7.3 Category management |
| Order fulfillment, refunds | 7.4 Order management |
| Customer lookup | 7.5 Customer management |
| Stock and low-stock alerts | 7.6 Inventory management |
| Coupons, campaigns, featured rails | 7.7 Marketing management |
| Pages, policies, blog posts | 7.8 CMS management |
| Review moderation | 7.9 Review management |
| Staff roles | 7.10 Staff & permissions |
| Store settings, tax, shipping | 7.11 Settings |
| Who changed what | 7.12 Audit logs |

### 8.2 Payments

`references/payment-integration.md` owns the provider contract. The storefront's obligations from it:

- Use the provider's hosted checkout or client-side element so card data never touches your server.
- Create the order **before** the payment attempt (as in Section 5.4) so the webhook always has an order to reference.
- Webhook signature verification, replay protection, and event-id uniqueness are mandatory.
- Capture, void, and refund flows are initiated from the admin order module and reflected in `payment_status`.
- Store only the provider's payment intent / charge id, amount, currency, and status.

### 8.3 SEO requirements

`references/seo-and-content.md` owns the full checklist. The commerce-specific minimum:

| Page | Metadata | Structured data |
|---|---|---|
| Homepage | Title template, description, OG/Twitter, canonical | `Organization` + `WebSite` (with `SearchAction`) |
| Category / subcategory | Unique title and description from CMS, canonical | `BreadcrumbList` + `CollectionPage`/`ItemList` |
| Product detail | Title = product + brand, description, canonical, OG product image | `Product` with `offers` (price, `priceCurrency`, `availability`, `url`, `priceValidUntil`), `AggregateRating` when `rating_count > 0`, `BreadcrumbList` |
| Blog article | Title, author, published time, OG image | `BlogPosting` + `BreadcrumbList` |
| Brand/About | Title, description | `Organization` |
| All pages | `robots`, `sitemap` inclusion | — |

Rules:

- `availability` in `Product` JSON-LD must reflect live stock: `InStock`, `OutOfStock`, or `PreOrder` — derived from `variant_availability`, never hardcoded.
- Prices in JSON-LD are the server-computed current price in the correct currency and format.
- The product URL in JSON-LD must be the canonical absolute URL including the deployment origin.
- Structured data must validate against the schema.org definition and pass Google's Rich Results Test before release.

### 8.4 Performance budget

| Metric | Target |
|---|---|
| LCP (mobile) | < 2.5 s |
| INP | < 200 ms |
| CLS | < 0.1 |
| Initial JS | < 200 KB gzip for a listing route |
| Image | Modern formats, responsive `sizes`, `priority` only on the LCP image |

---

## 9. Testing Focus

### 9.1 Unit (Vitest)

- `computeCartTotals` — subtotal, discount, shipping, tax, grand total arithmetic; integer cents; no float drift.
- Coupon validation — expiry window, min subtotal, usage limits, per-user limit, percentage cap, free shipping.
- Shipping method eligibility — zone, weight band, subtotal band, free-shipping threshold.
- Variant resolution — exact attribute match, no partial matches, inactive variants rejected.
- Product attribute parsing and slug generation.

### 9.2 Integration (Vitest against a test Supabase project)

- Add to cart clamps to available stock.
- Cart merge on sign-in sums quantities and clamps.
- RLS: customer A cannot read customer B's cart, orders, addresses, wishlist, or reviews.
- Guest order lookup requires the matching email.
- Order creation is idempotent for the same key; a second call returns the same order number.
- Insufficient stock inside `create_order_with_items` raises and leaves no partial order.
- Coupon redemption increments `times_used` exactly once per order.
- Reviews require a delivered order containing the variant.
- `variant_availability` reflects `on_hand − reserved`.

### 9.3 E2E (Playwright)

| Scenario | Assertion |
|---|---|
| Browse → filter → sort → paginate | URL params update; grid order matches the sort; filter chips reflect state |
| Search | Results change with `q`; empty state appears for no matches |
| PDP → select variant → add to cart | Drawer shows the recomputed server total, not a client-computed one |
| Cart → change quantity → apply coupon | Totals update to server values; removing the coupon restores the original total |
| Checkout → place order | Confirmation page shows the order number; the order exists with the same total |
| Double-click "Place order" | Exactly one order is created |
| Payment webhook replay | Order status changes once; a replayed event changes nothing |
| Login → account | Order history shows only the signed-in user's orders |
| Wishlist as guest → login | Redirect, then the item is present after sign-in |
| Admin can ship an order | Customer tracking page shows "Shipped" with a tracking number |
| Stock sold out while in cart | Add-to-cart and checkout both fail with a clear message |
| Mobile viewport (390×844) | Filters open in a sheet; the sticky buy bar is reachable; no horizontal scroll |

### 9.4 Accessibility (axe-core)

- Cart drawer traps focus, closes on Escape, restores focus to the trigger.
- Quantity stepper buttons have accessible names that include the item ("Increase quantity for Aero Runner 3 / Onyx / EU 42").
- Variant swatches expose `aria-pressed` and a text label alongside color.
- Filter checkboxes are real inputs with visible labels; results update is announced via an `aria-live` region.
- Reviews' star rating is exposed as text ("Rated 4 out of 5"), not only as glyphs.
- Color contrast ≥ 4.5:1 for text, including the price and the sale price (strikethrough original price must still meet contrast).
- The whole checkout is operable by keyboard, with a visible focus ring and an error summary linked to the failing field.

### 9.5 Security regression

- Posting a modified `price` in the add-to-cart request has no effect on the stored cart.
- Posting a `discount_total` in checkout is ignored; the server recomputes it.
- A cart item referencing another product's variant is rejected.
- Order numbers are non-enumerable; `/checkout/confirmation/<guess>` returns no order data without a session/token.
- Coupon enumeration is rate-limited and returns an identical error for unknown and inactive codes.
- SQL injection attempts in `q`, facet params, and path segments are parameterized.
- Webhook requests without a valid signature are rejected with no state change.
