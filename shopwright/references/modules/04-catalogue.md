# Module 04 — Catalogue

The catalogue is the part of a store a shopper actually touches. This module defines
what a product is, what a variant is, how options become variants, how media is
attached, and how the storefront must behave when the catalogue is thin.

## Scope

**In scope.** Products, variants, options, media, inventory, collections, the SEO
fields, and reviews. The product model, the variant model, and the rules that keep a
variant addressable.

**Out of scope.** The price engine (module 05), stock mechanics (module 08), and the
page layout (module 03). This module decides what a product *is*; the other modules
decide what it costs, whether it is in stock, and how it appears.

**The model.** A product is a sellable model. A variant is a specific sellable
configuration of it — a size, a colour, a length. If two configurations differ in
price, stock, weight, or SKU, they are two variants.

## Data model

### `products`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `name` | text | Not null |
| `slug` | text | Unique, url-safe, stable once published |
| `tagline` | text | One line, used on the card |
| `description` | text | Long form. Sanitised on write, encoded on render |
| `price_minor` | bigint | The lowest variant price, denormalised for listing. Check not negative |
| `currency` | text | ISO code |
| `category_id` | uuid | References `categories` |
| `published` | boolean | Not null, default false. Only published rows are public |
| `seo_title` | text | Optional override. Falls back to `name` |
| `seo_description` | text | Optional override. Falls back to `tagline` |
| `created_at` | timestamptz | Not null, default now |
| `updated_at` | timestamptz | Not null, default now |

### `product_variants`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `product_id` | uuid | References `products`, cascade on delete |
| `sku` | text | Unique. The addressable identifier for stock and fulfilment |
| `color_name` | text | Nullable |
| `color_hex` | text | Nullable. A swatch colour, never a layout decision |
| `size_label` | text | Nullable. For example `42`, `M`, `One size` |
| `size_sort` | integer | Nullable. The ordering that makes `42` come before `100` |
| `price_minor` | bigint | Not null. Check not negative |
| `currency` | text | Not null |
| `active` | boolean | Not null, default true |
| `weight_grams` | integer | Nullable. Needed once shipping is calculated by weight |

### The option-to-variant rule

Options are axes. A product with one axis (size) has one variant per size. A
product with two axes (size × colour) has one variant per combination that actually
exists — not the full cross product. Three sizes and two colours give six variants
when all six exist, and four when two combinations were never manufactured.

**Variant uniqueness.** The pair (product, sku) is unique, and so is the combination
of non-null option columns within a product. Two variants of one product cannot
share a size and a colour.

**Explicit columns, not a blob.** `product_variants` carries `color_name`,
`color_hex`, `size_label` and `size_sort` as real columns, so a filter on size is a
SQL filter and an ordering is a numeric sort. A JSONB attributes blob is a
legitimate alternative for a catalogue with many option axes — if you choose it, say
so in the brief and keep the table name `product_variants` so every other document
still reads stock correctly.

### `product_images`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key |
| `product_id` | uuid | References `products` |
| `variant_id` | uuid | Nullable. A null means the image belongs to the model |
| `url` | text | Not null. Served from a separate origin |
| `alt` | text | Not null. Describes the product, not the file |
| `position` | integer | Not null. The gallery order |
| `width` | integer | Not null. Used to reserve space and avoid layout shift |
| `height` | integer | Not null |

### Collections, categories, reviews

- `categories` is the navigational tree; `collections` is the curated tree. A
  product can be in many collections and many categories. `collection_products` is
  the join, with a `position` column for manual ordering.
- `reviews` carries `product_id`, `variant_id`, `author_id`, `rating`, `title`,
  `body`, `status` (`pending`, `published`, `rejected`), `created_at`. Only
  `published` rows are public, and only the author may edit their own.

## Routes

| Route | Reads | Writes |
|---|---|---|
| `/shop` | `products`, `product_variants`, `categories` | none |
| `/category/[slug]` | `products`, `categories` | none |
| `/collection/[slug]` | `products`, `collections`, `collection_products` | none |
| `/product/[slug]` | `products`, `product_variants`, `product_images`, `reviews` | none |
| `/quick-view` | the same, a subset | none |
| `/admin/products` | all catalogue tables | `products`, `product_variants`, `product_images` |
| `/admin/inventory` | `inventory`, `inventory_movements` | stock adjustments |

Product creation is an admin action, not a public one. There is no public route
that writes a product.

## UI states

| State | Where | Behaviour |
|---|---|---|
| Product with no images | Product page | A deliberate placeholder block with the product's aspect ratio. Never a broken image icon |
| Product with one variant | Product page | No variant picker. The variant is the product |
| Product with several variants | Product page | A picker per axis. An unavailable option is disabled and says why |
| Selected variant out of stock | Product page | Add to cart is disabled with the reason beside it, not only in a toast |
| Variant price differs from the product price | Product page | The variant price is shown. The product price is shown as "from" |
| Zero results after filtering | Listing | Says which filter removed everything and offers a way to clear it |
| No products at all | Listing | Says the catalogue is empty and what happens next |
| No reviews yet | Product page | Says reviews are not present rather than showing an empty carousel |
| Long product name | Card, product page | Truncates on the card, wraps on the detail page |

## Security requirements

- **The variant identifier is validated server-side.** A client that posts a variant
  identifier the product does not own is rejected. The server re-reads price, stock
  and SKU from the database — it never trusts the value the browser sent.
- **Media is served from a separate origin** or a storage bucket with its own
  access rules. Uploaded files are content-sniffed, size- and type-limited, and
  never executed from the application origin.
- **Descriptions are sanitised on write** and encoded on render. Raw markup in a
  product description is stored cross-site scripting.
- **Only published products are public.** `published = false` is the switch, and the
  row-level-security policy is what enforces it, not the query that happens to
  filter it.
- **Reviews are not a rating injection point.** A review is published only when it
  is approved, and the structured data in module 12 must show exactly the reviews
  that are visible.
- **Slugs are unique and immutable once published.** A slug that changes breaks
  inbound links; changing one needs a permanent redirect.

## Acceptance tests

1. A product with two option axes produces exactly one variant per existing
   combination, and no two variants share a SKU.
2. Adding an out-of-stock variant to the cart is rejected server-side, even when the
   request is crafted by hand.
3. The price shown on the card, on the product page and in the cart is the price the
   server computes from `product_variants` — not a value sent by the browser.
4. A product with no images renders a placeholder block, not a broken image.
5. Every published product has a non-empty `alt` on every image.
6. An unpublished product returns a 404 on its public route and does not appear in a
   listing.
7. A customer cannot edit another customer's review, and cannot publish their own
   without approval.
8. Filtering by size orders by `size_sort`, so `42` precedes `100`.
9. The listing renders at least two distinguishable empty states.
10. A product description containing markup is stored sanitised and rendered encoded.

## Do not

- Do not create a product without at least one variant.
- Do not store a formatted price. Store integer minor units and a currency.
- Do not store a price on the client and trust it at the cart or the checkout.
- Do not hide a variant's absence of stock only in the interface; enforce it in the
  service.
- Do not use a JSONB attributes blob when explicit columns are needed for the
  filters and sorts you actually have.
- Do not allow a customer to write a product, a variant or a price.
- Do not let a review influence a product's public rating before it is published.
- Do not reuse a slug.
