# Module 13 — Performance

Performance is a budget, not an aspiration. Every page has a number it must hit, and
the number is checked in CI or it is a wish.

## Scope

**In scope.** The Core Web Vitals budget, the image strategy, caching, bundle
limits, font loading, and the cost each of those choices carries.

**Out of scope.** The rendering framework itself and the hosting platform (module 19).
This module sets the budget and the rules; module 19 ships it.

**The budget.** These are the numbers every public page is measured against.

| Metric | Target | Measured at | Notes |
|---|---|---|---|
| LCP | Under 2.5 s | 75th percentile, mobile | The largest contentful element |
| INP | Under 200 ms | 75th percentile | Interaction to next paint |
| CLS | Under 0.1 | 75th percentile | Cumulative layout shift |
| TTFB | Under 800 ms | Median | Time to first byte from the edge |
| Transfer | Under 200 KB | Critical path | Compressed HTML, CSS and JavaScript |
| JavaScript | Under 150 KB | Per route, compressed | Excluding the framework runtime |
| Fonts | 2 families, 2 weights each | — | Subset to the characters used |
| Largest image | Under 150 KB | Per page | Served in a modern format |

## Data model

No table. The cache is the data structure that matters:

| Key | Contents | Lifetime |
|---|---|---|
| `product:{slug}:{variantSet}` | The rendered product data | Until the product changes |
| `listing:{query}:{page}` | A rendered listing | Short — minutes |
| `cms:{slug}` | A published page | Until it is edited |
| `catalogue:categories` | The taxonomy | Until it is edited |

A cache key includes every input that changes the result. A listing key that omits
the filter set serves one shopper's filtered results to another.

## Routes

| Surface | Strategy |
|---|---|
| `/` | Server-rendered, cached at the edge, revalidated on a content change |
| `/shop` | Server-rendered, cached briefly, invalidated when a product changes |
| `/product/[slug]` | Server-rendered, cached per variant set, invalidated on a product write |
| `/cart`, `/checkout` | Never cached. Not at the edge, not in a shared cache |
| `/account/*`, `/admin/*` | Never cached, and marked `private, no-store` |
| Static assets | Immutable, one year, content-hashed |

## UI states

Performance has states too, and they are design decisions.

| State | Rule |
|---|---|
| Skeleton | Matches the shape of the content it replaces. Reserves the space so nothing shifts |
| Lazy boundary | Below-the-fold media loads on approach, with a reserved aspect ratio |
| Image placeholder | A blurred low-resolution version, or a solid block in the dominant colour. Never a layout shift |
| Optimistic update | The interface reflects the change immediately and rolls back visibly on failure |
| Font swap | `font-display: swap` with a metric-matched fallback, so the fallback occupies the same space |
| Slow connection | The page still renders its content. The heaviest media is the last thing to arrive |

## Security requirements

- **A personalised response is never stored in a shared cache.** A cart, a checkout
  and an account page are marked `private, no-store`. A shared cache that stores
  them serves one customer's basket to another.
- **The cache key includes the authorisation context** for any response that varies
  by session. If it does not, either the response is identical for everyone or it
  must not be cached.
- **Third-party scripts are minimised, pinned and integrity-checked.** A script
  loaded from a vendor is the vendor's code running with the shop's permissions.
- **Subresource Integrity is set** on every third-party script and style.
- **A strict Content Security Policy** limits where a script may come from, which
  bounds the damage a compromised vendor can do.
- **Secrets are never in the client bundle.** A value in a `NEXT_PUBLIC_` variable is
  public, whatever the name suggests.
- **Error responses do not leak internals.** A stack trace in a public error page is
  a map of the application.

## Acceptance tests

1. A Lighthouse run on the home, listing and product routes records LCP, INP and CLS
   against the budget, and the numbers are pasted into the completion report.
2. Every image below the fold is lazy-loaded and has a reserved aspect ratio.
3. The largest contentful element has a priority hint.
4. The critical-path transfer is under the budget, measured on a throttled profile.
5. Every route's JavaScript bundle is under the per-route budget.
6. No page shifts after it settles; CLS is measured, not assumed.
7. A `no-store` header is present on the cart, the checkout and every account route.
8. Every third-party script carries a Subresource Integrity attribute.
9. No secret appears in the built client bundle. Grep the output for the names of
   every environment variable marked secret.
10. A public error page contains no stack trace, no file path and no internal
    hostname.

## Do not

- Do not ship an unoptimised hero image.
- Do not load a third-party script on the checkout that the checkout does not need.
- Do not animate `height`, `box-shadow` or `filter`; they force layout on every
  frame.
- Do not cache a personalised response in a shared cache.
- Do not put a secret in a client-visible environment variable.
- Do not render above-the-fold content only on the client.
- Do not let a font load in a way that moves the text when it arrives.
- Do not claim a performance number you did not measure.
