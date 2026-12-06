# Module 03 — Information architecture

Before a component is written, the map exists. This module produces the route map,
the entity list, the security boundaries and the admin module list. Ten minutes here
prevents a rewrite later.

## Scope

**In scope.** The page inventory for a store; the route map split by audience; the
entity list; the security boundaries between public, account and admin; the decision
about which surfaces are server-rendered and which are client islands.

**Out of scope.** The visual design (module 02), the data model detail (module 04),
and the implementation of each page (modules 04 to 06).

**The rule that decides everything else.** A route's audience decides who may see it.
Write the map with the audience in the first column, not as a afterthought.

## Data model

The route map is derived from the entities. Each public route reads from a known set:

| Route family | Reads from |
|---|---|
| Listing | `products`, `product_variants`, `categories`, `collections` |
| Product | `products`, `product_variants`, `product_images`, `reviews`, `inventory` |
| Cart | `carts`, `cart_items`, `coupons` |
| Checkout | `carts`, `addresses`, `products`, `product_variants` |
| Account | `profiles`, `orders`, `addresses`, `wishlists`, `notifications` |
| Admin | every table, through the permission matrix |

**The security boundary table.** This is the most important table in the module.

| Boundary | Rule |
|---|---|
| Public ↔ Account | An account route requires a verified session; a guest sees a sign-in prompt, not an error |
| Public ↔ Admin | The admin is a separate application surface. A separate origin is stronger than a path prefix and is the recommended setup |
| Read ↔ Write | A page may read what the session entitles it to. Writes go through a server action or a route handler that re-checks the session |
| Storefront ↔ Admin | No shared layout, no shared navigation, no shared session assumption. An admin session is not a storefront session with more rights |

**Route groups are not a security boundary.** A directory named `(admin)` changes
routing, not authorisation. Say this in the brief so nobody later mistakes the
folder for the control.

## Routes

A store's route map, with the audience on every row.

| # | Route | Audience | Rendering | Notes |
|---|---|---|---|---|
| 1 | `/` | Public | Server | Hero, featured products, trust markers |
| 2 | `/shop` | Public | Server | Listing with facets, sort and pagination |
| 3 | `/category/[slug]` | Public | Server | Category listing, inherits the facet machinery |
| 4 | `/collection/[slug]` | Public | Server | Curated listing, no facets |
| 5 | `/product/[slug]` | Public | Server | Gallery, variants, price, add to cart |
| 6 | `/quick-view` | Public | Client island | Dialog over the listing; the data still comes from the server |
| 7 | `/cart` | Public | Server | Server-recomputed totals |
| 8 | `/checkout` | Public | Server | Address, shipping, payment, review |
| 9 | `/order/[id]/confirmation` | Public | Server | Scoped to the session or the order token |
| 10 | `/search` | Public | Server | Query-driven listing |
| 11 | `/wishlist` | Account | Server | Needs a session |
| 12 | `/account` and its children | Account | Server | Profile, orders, addresses, data export, deletion |
| 13 | `/login` `/register` `/verify` `/forgot-password` `/reset-password` | Public | Server | Authentication surface |
| 14 | `/pages/[slug]` | Public | Server | Legal and editorial content from `cms_pages` |
| 15 | `/admin` and its children | Admin | Server | Separate layout, separate origin |
| 16 | `/sitemap.xml` `/robots.txt` | Public | Server | Generated from published rows |

**Admin route map.** Each admin route maps to a module and to the permission that
opens it.

| Route | Module | Permission |
|---|---|---|
| `/admin` | Dashboard | `admin.access` |
| `/admin/products` | Catalogue | `products.read` |
| `/admin/products/[id]` | Catalogue editor | `products.write` |
| `/admin/inventory` | Stock | `inventory.read` |
| `/admin/orders` | Fulfilment | `orders.read` |
| `/admin/orders/[id]` | One order | `orders.read` |
| `/admin/customers` | Customers | `customers.read` |
| `/admin/coupons` | Discounts | `coupons.write` |
| `/admin/content` | Pages and banners | `content.write` |
| `/admin/reviews` | Moderation | `reviews.write` |
| `/admin/staff` | Staff and roles | `staff.write` |
| `/admin/audit` | Audit log | `audit.read` |

## UI states

| State | Where | Behaviour |
|---|---|---|
| Listing with results | `/shop` | Result count, the applied filters, a sort control |
| Listing with no results because of a filter | `/shop` | Says which filter removed everything and offers a way to clear it. Distinct from an empty catalogue |
| Listing with no products at all | `/shop` | Says the catalogue is empty and what happens next. Does not say "no results found" |
| Product with one variant | `/product/[slug]` | No variant picker; the variant is selected implicitly |
| Product with several variants | `/product/[slug]` | A picker; the unavailable options are disabled and say why |
| Product with no imagery | `/product/[slug]` | A deliberate placeholder shape, not a broken image |
| Cart with items | `/cart` | Line items, per-line price, server-computed summary |
| Empty cart | `/cart` | Explains what a cart is and links to the shop |
| Guest account route | `/account` | A sign-in prompt, not a 403 |
| Admin, signed out | `/admin` | A sign-in prompt on the admin surface |
| Admin, signed in, no permission | `/admin/products` | A plain "you do not have access" page that names the permission |
| Not found | any | A real 404 with a route back into the shop |

## Security requirements

- **Deny by default.** Every route declares its audience and its permission. A route
  with no declared permission is a private route.
- **The admin is a separate application.** Separate origin, separate layout, separate
  session handling, its own middleware. Sharing a cookie domain between the shop and
  the back-office is a common cause of privilege bleed.
- **No client-side-only protection.** A hidden button is not authorisation. The
  server re-checks the session on every action.
- **Query parameters are user input.** A filter, a sort key and a page number are
  validated against an allowlist before they reach the database. A sort key that is
  not allowlisted is rejected, never interpolated.
- **Index and cart routes are not indexable.** They also must not be cacheable in a
  shared cache, because they can be personalised.
- **Order confirmation is scoped.** The route accepts an order identifier and either
  a session that owns it or a single-use token; it never lists orders.

## Acceptance tests

1. Every route in the map has an audience and, where it is not public, a permission.
2. A route that is not in the map does not exist.
3. An unauthenticated request to an account route returns a sign-in prompt, not a
   stack trace and not a 200 with private data.
4. A signed-in customer requesting an admin route is refused, and the refusal is
   logged.
5. A sort key outside the allowlist is rejected with a 400 rather than reaching the
   database.
6. The listing renders two distinguishable empty states, and they say different
   things.
7. The order confirmation route never returns an order the caller does not own.
8. The admin layout shares no component with the storefront layout.

## Do not

- Do not add a cart, a basket or a checkout to a catalogue that has no stock.
- Do not protect a route by hiding its link.
- Do not treat a route group as a security boundary.
- Do not pass a sort key, a column name or a filter name straight into a query.
- Do not list orders or addresses on a public route.
- Do not let the admin and the storefront share a layout, a navigation or a session
  assumption.
- Do not cache a personalised response in a shared cache.
