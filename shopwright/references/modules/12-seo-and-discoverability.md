# Module 12 — SEO and discoverability

Search engines and social networks read two things: the metadata a page emits, and
whether what it claims is true. Both are worth getting right, and the second one is
the one people get wrong.

## Scope

**In scope.** Page metadata, structured data, the sitemap, `robots.txt`, canonical
URLs, Open Graph, and the rule that what is marked up must be what is visible.

**Out of scope.** Content strategy, paid acquisition, and the search index itself
(module 13). This module is about what the page declares about itself.

**The rule.** A structured-data block that claims a rating the page does not show is
a lie that a search engine will eventually punish. Mark up only what is visible.

## Data model

### The metadata fields

| Entity | Fields |
|---|---|
| `products` | `seo_title`, `seo_description`, `slug`, `name`, `description`, `price_minor`, `currency`, `published` |
| `cms_pages` | `seo_title`, `seo_description`, `slug`, `title`, `body`, `status` |
| `categories` | `slug`, `name`, `description` |
| `collections` | `slug`, `name`, `description` |

The override fields fall back to the entity's own name or description when empty. A
product with no `seo_title` is still indexable, and the fallback is deterministic.

### The sitemap source

| URL | Source | Frequency |
|---|---|---|
| `/` | Static | Weekly |
| `/shop` | Static | Weekly |
| `/category/[slug]` | `categories` where the parent is published | Weekly |
| `/collection/[slug]` | `collections` | Weekly |
| `/product/[slug]` | `products` where `published` is true | Daily |
| `/pages/[slug]` | `cms_pages` where `status` is `published` | Weekly |
| `/search` | — | Excluded |
| `/cart`, `/checkout` | — | Excluded |
| `/account/*`, `/admin/*` | — | Excluded |

## Routes

| Route | Method | Purpose |
|---|---|---|
| `/sitemap.xml` | GET | The sitemap, generated from published rows |
| `/sitemap-index.xml` | GET | The index, if the sitemap is sharded |
| `/robots.txt` | GET | The crawler policy |
| `/api/seo/products/[slug]` | GET | The structured data for a product |

### The structured data

Three types, each with its own rules.

**Product.** `@type: Product`, with `name`, `description`, `image`, `sku`,
`offers` (price, priceCurrency, availability, url) and `aggregateRating` **only when
the page actually shows a rating and there are published reviews**. A product with no
reviews has no `aggregateRating` key at all — an empty one is a false claim.

**BreadcrumbList.** One entry per level, from the home page down to the product.
The last entry is the current page.

**Organization.** `name`, `url`, `logo`, and `sameAs` links to the store's own
profiles. Nothing that is not true.

## UI states

| State | Behaviour |
|---|---|
| Page with no image | The Open Graph image falls back to the store's default. A missing product image must not break the preview |
| Product with no reviews | No `aggregateRating`. The page shows that there are no reviews |
| Product with one review | `aggregateRating` with `reviewCount: 1` and `ratingValue` that review's score |
| Page with no SEO override | The fallback title and description are used, deterministically |
| Long title | Truncated at a sensible length. The truncation is visible in the preview, not silent |
| Page not published | Absent from the sitemap and returns a 404 |

## Security requirements

- **Canonical URLs are validated against the allowed host.** A canonical that points
  at another domain hands the ranking to someone else, and an open canonical is a
  hijack vector.
- **The sitemap contains only public URLs.** No account route, no admin route, no
  query string with personal data, no unpublished page.
- **`robots.txt` excludes the private surfaces** and does not accidentally exclude
  the whole site.
- **No secrets or personal data in metadata.** A product description, a page title
  and an Open Graph tag are all public.
- **Structured data contains only visible facts.** A price in the markup equals the
  price on the page. A rating equals the displayed rating. Availability equals the
  real availability.
- **User-supplied content is escaped** before it reaches a meta tag, so a product
  name containing a quote cannot break out of the attribute.
- **The sitemap is generated, not written by hand.** A hand-maintained sitemap goes
  stale on the day a product is published.

## Acceptance tests

1. Every published product appears in the sitemap; no unpublished product does.
2. `/cart`, `/checkout`, `/search`, `/account` and `/admin` are absent from the
   sitemap and excluded by `robots.txt`.
3. A page with no reviews emits no `aggregateRating` key.
4. A page with reviews emits a rating equal to the displayed rating and a count
   equal to the number of published reviews.
5. The `offers.price` in the markup equals the price shown on the page, in the
   same currency.
6. Every page has a non-empty title and description, and neither exceeds the length
   at which a search engine truncates them.
7. Every page declares `metadataBase`, so Open Graph URLs are absolute.
8. A canonical URL on every indexable page points at the same host.
9. The structured data parses as valid JSON and validates against the schema the
   search engine publishes.
10. A product name containing a double quote does not break the meta tag.

## Do not

- Do not mark up a rating the page does not show.
- Do not put a canonical URL on another domain.
- Do not index a filter, a cart, a checkout or an account route.
- Do not hand-maintain the sitemap.
- Do not let an unpublished page reach a sitemap.
- Do not put a personal address, an internal hostname or a secret in a meta tag.
- Do not claim a rating, a review count or a certification that does not exist.
- Do not forget `metadataBase`; every social preview URL depends on it.
