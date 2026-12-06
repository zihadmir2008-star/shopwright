# SEO & Content Reference

Executable rules for metadata, structured data, technical SEO, and honest content for a
Next.js App Router site built by this skill.

Applies to: Next.js App Router (metadata API, `sitemap.ts`, `robots.ts`, route groups),
React Server Components, `next/og`, Supabase.

Sibling references (path is relative to the skill root):
`references/backend-architecture.md`, `references/accessibility-and-performance.md`,
`references/testing-and-quality-assurance.md`, `references/acceptance-criteria.md`.

---

## 1. Non-negotiable rules

1. Never emit a rating, review count, testimonial, certification, award, address, phone
   number, or business fact that does not exist in the database or in a file the user
   supplied. Missing data means the property is **omitted**, never invented.
2. Never index a URL whose content is generated from placeholder text in a production build.
3. Every indexable route has a unique `<title>` and `<meta name="description">`.
4. Every indexable route has one canonical URL. No route self-canonicalizes to a URL that
   returns a different status code.
5. Structured data must describe what is visible on the page. If a visitor cannot see the
   price, the JSON-LD must not carry a price.
6. Do not hardcode dependency versions in any file. Install the latest stable release, then
   pin the resolved version in `package.json` and commit `package-lock.json`.

### Install and pin the SEO toolchain

```bash
# install latest stable, then pin the resolved versions that the registry reports
npm install next@latest react@latest react-dom@latest
npm ls next react react-dom --depth=0
# write the exact versions printed above into package.json "dependencies",
# then commit package-lock.json so CI and production install identical builds
```

Before writing any `next/og` code, confirm the current API surface in the official docs
(`nextjs.org/docs/app/api-reference/file-conventions/opengraph-image`) and the metadata API
(`nextjs.org/docs/app/api-reference/functions/generate-metadata`). The metadata API keys used
below are stable, but confirm field names before relying on them.

---

## 2. Metadata strategy

### 2.1 Root layout: the single source of site defaults

```tsx
// src/app/layout.tsx
import type { Metadata, Viewport } from 'next';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.defaultTitle,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  referrer: 'origin-when-cross-origin',
  formatDetection: { telephone: false, address: false, email: false },
  alternates: {
    canonical: '/',
    languages: {
      'bn-BD': '/bn',
      'en-US': '/en',
      'x-default': '/en',
    },
  },
  openGraph: {
    type: 'website',
    siteName: siteConfig.name,
    locale: 'en_US',
    alternateLocale: ['bn_BD'],
    url: siteConfig.url,
    title: siteConfig.defaultTitle,
    description: siteConfig.description,
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.defaultTitle,
    description: siteConfig.description,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};
```

Rules:

- `metadataBase` must be an absolute URL from config. Without it, `openGraph.images` that are
  relative paths produce broken absolute URLs.
- The `title.template` applies to every child segment. To bypass it (rare — the home page and
  campaign landing pages), set `title: { absolute: '...' }`.
- `viewport` is exported separately in the App Router. Do not put `viewport` inside `metadata`;
  it is ignored there and produces a console warning.

### 2.2 Per-route metadata

Static route:

```tsx
// src/app/[locale]/about/page.tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description:
    'How our workshop sources, repairs, and resoles footwear, and what our warranty covers.',
  alternates: { canonical: '/en/about' },
};
```

Dynamic route: fetch the entity, then build metadata from real fields only.

```tsx
// src/app/[locale]/products/[slug]/page.tsx
import type { Metadata } from 'next';
import { getProductBySlug } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);

  // A product that is missing or not published must not resolve to an indexable page.
  if (!product || product.status !== 'published') {
    return { title: 'Product not available', robots: { index: false, follow: false } };
  }

  return {
    title: product.name,
    description: product.seoDescription ?? product.shortDescription,
    alternates: {
      canonical: `/${locale}/products/${product.slug}`,
      languages: {
        'bn-BD': `/bn/products/${product.slug}`,
        'en-US': `/en/products/${product.slug}`,
      },
    },
    openGraph: {
      type: 'website',
      title: product.name,
      description: product.seoDescription ?? product.shortDescription,
      images: product.heroImagePath
        ? [{ url: product.heroImagePath, width: 1200, height: 630, alt: product.name }]
        : undefined,
    },
  };
}
```

Note the `params` type: in the App Router, `params` is a Promise and must be awaited.

### 2.3 Description rules

| Rule | Value | Why |
| --- | --- | --- |
| Minimum length | 70 characters | Below this, the snippet is usually truncated mid-sentence and loses the qualifier that made it useful. |
| Maximum length | 160 characters | Google truncates around this point on desktop; the tail is not rendered. |
| Uniqueness | 100% unique per indexable route | Duplicate descriptions are treated as a hint that the pages are near-duplicates. |
| Content | Category + differentiator + action | The reader must learn what the page is and what they can do on it without opening it. |
| Prohibited | Keyword lists, price promises, superlatives that are not verifiable | Inflated claims reduce click-through and can breach advertising policy. |

Generate descriptions from real fields in a deterministic order, then clamp:

```ts
// src/lib/seo/description.ts
const MIN = 70;
const MAX = 160;

export function buildDescription(parts: Array<string | null | undefined>): string {
  const text = parts
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' — ')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length <= MAX) return text;
  const cut = text.slice(0, MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > MIN ? cut.slice(0, lastSpace) : cut).trim()}\u2026`;
}
```

Never let a description fall back to "lorem"-style filler. If the source data is empty, the
route must not be indexable — return `robots: { index: false }` instead of shipping a generic
sentence to every route.

### 2.4 Open Graph and Twitter card images with `next/og`

File-convention OG images are the cheapest correct option: Next.js renders them at build
time (static routes) or request time (dynamic routes) and injects the `<meta>` tags.

```tsx
// src/app/[locale]/opengraph-image.tsx
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'Brand storefront cover';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 64,
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          color: '#f8fafc',
          fontSize: 48,
        }}
      >
        <div style={{ display: 'flex', fontSize: 30, letterSpacing: 2, opacity: 0.8 }}>
          BRAND
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 700 }}>Built to last.</div>
          <div style={{ display: 'flex', fontSize: 30, opacity: 0.85 }}>
            Footwear, repaired and resold.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
```

Product-level OG image, dynamic per product, using real product data only:

```tsx
// src/app/[locale]/products/[slug]/opengraph-image.tsx
import { ImageResponse } from 'next/og';
import { getProductBySlug } from '@/lib/catalog';

export const runtime = 'nodejs';
export const alt = 'Product image';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ProductOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  const name = product?.name ?? 'Product';
  const subtitle = product?.shortDescription ?? '';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: '#ffffff',
          color: '#0f172a',
          fontSize: 40,
        }}
      >
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 700 }}>{name}</div>
        <div style={{ display: 'flex', marginTop: 24, fontSize: 36, opacity: 0.75 }}>
          {subtitle}
        </div>
      </div>
    ),
    { ...size },
  );
}
```

Rules for OG/Twitter images:

- One image per page is enough. Reuse the brand image only when the page has no better one.
- Dimensions 1200×630 (`summary_large_image`). Provide `alt` that describes the image content,
  not the brand name only.
- Do not render a price, discount percentage, or rating badge into the image unless the same
  number is visible on the page itself.
- `next/og` renders on a restricted runtime: only flexbox layout, a fixed set of CSS
  properties, and system or explicitly loaded fonts. Do not use `background-image` with an
  external URL — load the image as a data URI or skip it.
- If you need a custom font, fetch it at module scope and pass it to `ImageResponse`:

```ts
// src/app/opengraph-image.tsx
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const fontData = await readFile(join(process.cwd(), 'src/assets/fonts/brand.ttf'));
const font = { name: 'Brand', data: fontData, style: 'normal' as const, weight: 700 as const };

export default async function Image() {
  return new ImageResponse(/* ... */, { fonts: [font] });
}
```

### 2.5 Canonical URLs: the filter and pagination matrix

The rule is simple: **the base category is the canonical indexable unit; every filtered,
sorted, or searched variant is `noindex, follow` and canonicalizes to the base category.**

| URL | Index | Follow | Canonical | Rationale |
| --- | --- | --- | --- | --- |
| `/en/shop` | yes | yes | `/en/shop` | The category page is the indexable unit. |
| `/en/shop/page/2` | yes | yes | `/en/shop/page/2` | Paginated pages are distinct documents with their own content. |
| `/en/shop?color=red&size=42` | no | yes | `/en/shop` | Facet combinations are infinite; they must not enter the index. |
| `/en/shop?sort=price_asc` | no | yes | `/en/shop` | Sort order is a view, not a document. |
| `/en/search?q=trainers` | no | yes | `/en/search` | Search results are user-generated and usually empty. |
| `/en/products/olive-runner` | yes | yes | `/en/products/olive-runner` | Entity page. |
| `/en/products/olive-runner?variant=2` | no | yes | `/en/products/olive-runner` | Variant selection is client state, not a separate page. |
| `/en/account/orders` | no | no | — | Private area; excluded from crawling entirely. |
| `/en/admin/products` | no | no | — | Private area; excluded from crawling entirely. |

Implement the rule centrally so no page can forget it:

```ts
// src/lib/seo/canonical.ts
export type CanonicalDecision = {
  canonical: string;
  robots: { index: boolean; follow: boolean };
};

const VIEW_PARAMS = ['q', 'sort', 'page', 'color', 'size', 'brand', 'price', 'tag', 'rating', 'variant'];

export function resolveCanonical(pathname: string, searchParams: URLSearchParams): CanonicalDecision {
  const privatePrefixes = ['/account', '/admin', '/checkout', '/api'];

  if (privatePrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return { canonical: pathname, robots: { index: false, follow: false } };
  }

  const hasViewParam = VIEW_PARAMS.some((param) => searchParams.has(param));

  if (hasViewParam) {
    return { canonical: pathname, robots: { index: false, follow: true } };
  }

  return { canonical: pathname, robots: { index: true, follow: true } };
}
```

For a paginated category, the canonical of page 2 stays `/en/shop/page/2` (it is its own
document). For any *filtered* URL, canonical is the category root — strip the view params
from the canonical rather than keeping the query string.

Server-rendered routes apply the decision in `generateMetadata`:

```ts
const decision = resolveCanonical(pathname, searchParams);
return {
  title,
  description,
  alternates: { canonical: decision.canonical },
  robots: decision.robots,
};
```

Additional rules:

- Never emit two canonical tags on one page. Next.js emits one `alternates.canonical`; do not
  add a hand-written `<link rel="canonical">` in the same layout.
- A redirect destination must keep its canonical self-referencing, otherwise the canonical
  points at a redirect and the page is dropped from the index.
- Never canonicalize a `noindex` page to an indexable page *and* keep it crawlable in a way
  that duplicates the base page's content. `noindex, follow` on a filtered variant is correct
  precisely because the content differs only in ordering.

### 2.6 Pagination links

Google stopped using `rel="next"` / `rel="prev"` as an indexing signal, but the attributes
remain valid link types and still help assistive technology and crawlers that follow them.
Always ship real, crawlable `<a href>` anchors — a JavaScript-only pager is the single most
common reason a paginated category is only partially crawled.

```tsx
// src/components/seo/Pagination.tsx
import Link from 'next/link';

type Props = {
  currentPage: number;
  totalPages: number;
  pageHref: (page: number) => string;
  basePath: string;
};

export function Pagination({ currentPage, totalPages, pageHref, basePath }: Props) {
  if (totalPages <= 1) return null;

  const previousHref = pageHref(currentPage - 1);
  const nextHref = pageHref(currentPage + 1);

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4">
      {currentPage > 1 ? (
        <Link href={previousHref} rel="prev" className="rounded-md border px-4 py-2">
          Previous page
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}

      <ol className="flex list-none items-center gap-1 p-0">
        {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
          <li key={page}>
            <Link
              href={pageHref(page)}
              aria-current={page === currentPage ? 'page' : undefined}
              aria-label={`Page ${page}`}
              className="px-3 py-2"
            >
              {page}
            </Link>
          </li>
        ))}
      </ol>

      {currentPage < totalPages ? (
        <Link href={nextHref} rel="next" className="rounded-md border px-4 py-2">
          Next page
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
}
```

The category page must link to page 2 from the HTML of page 1 — render the pager as a server
component, not behind a client-side "Load more" button, if the pages must be crawlable.

---

## 3. `sitemap.ts` and `robots.ts`

### 3.1 `src/app/sitemap.ts`

```ts
import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import { listPublishedProductSlugs, listPublishedCategorySlugs, listPublishedArticleSlugs } from '@/lib/catalog';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const languages = {
    'bn-BD': 'https://example.bn',
    'en-US': 'https://example.en',
  };

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteConfig.url}/en`, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteConfig.url}/bn`, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteConfig.url}/en/shop`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteConfig.url}/bn/shop`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteConfig.url}/en/about`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${siteConfig.url}/en/contact`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  const [products, categories, articles] = await Promise.all([
    listPublishedProductSlugs(),
    listPublishedCategorySlugs(),
    listPublishedArticleSlugs(),
  ]);

  const productRoutes: MetadataRoute.Sitemap = products.flatMap((product) => [
    {
      url: `${siteConfig.url}/en/products/${product.slug}`,
      lastModified: product.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: { languages: { 'bn-BD': `${siteConfig.url}/bn/products/${product.slug}` } },
    },
  ]);

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((category) => ({
    url: `${siteConfig.url}/en/shop/${category.slug}`,
    lastModified: category.updatedAt,
    changeFrequency: 'daily',
    priority: 0.7,
    alternates: { languages: { 'bn-BD': `${siteConfig.url}/bn/shop/${category.slug}` } },
  }));

  const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
    url: `${siteConfig.url}/en/blog/${article.slug}`,
    lastModified: article.publishedAt,
    changeFrequency: 'monthly',
    priority: 0.5,
    alternates: { languages: { 'bn-BD': `${siteConfig.url}/bn/blog/${article.slug}` } },
  }));

  return [...staticRoutes, ...categoryRoutes, ...productRoutes, ...articleRoutes];
}
```

Sitemap rules:

- Only 200-status, indexable, canonical URLs go in the sitemap. Never list filtered variants,
  `noindex` pages, redirects, or 404s.
- Split a sitemap at 50,000 URLs or 50 MB (uncompressed) per file. Implement a
  `sitemap.ts` plus `sitemap/[id].ts` route when the catalogue is large.
- `lastModified` must be a real timestamp from the row, not `new Date()`.
- The `alternates.languages` map must include an entry for every locale you serve, including
  the page itself.

### 3.2 `src/app/robots.ts`

```ts
import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin',
          '/account',
          '/checkout',
          '/_next/',
          '/search',
          '/*?*sort=',
          '/*?*q=',
          '/*?*variant=',
        ],
      },
      {
        userAgent: 'GPTBot',
        allow: '/',
        disallow: ['/api/', '/admin', '/account', '/checkout'],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
```

Robots rules:

- `robots.txt` controls crawling, not indexing. A page blocked by `robots.txt` can still be
  indexed from external links. Use the `noindex` meta robots tag (via the `robots` metadata
  field) for pages that must not be indexed.
- Never block the whole site while testing — a blocked site returns 200 but with no crawlable
  content.
- Verify the rendered output, not the source:
  `curl -s https://your-domain.example/robots.txt`.

---

## 4. Structured data (JSON-LD)

### 4.1 The `<JsonLd>` component

```tsx
// src/components/seo/JsonLd.tsx
type JsonLdEntry = Record<string, unknown>;

type Props = {
  data: JsonLdEntry | JsonLdEntry[];
};

export function JsonLd({ data }: Props) {
  const entries = Array.isArray(data) ? data : [data];

  return (
    <>
      {entries.map((entry, index) => (
        <script
          key={index}
          type="application/ld+json"
          // Serialised once at render time; `<` is escaped so a product name can never
          // terminate the script element or inject markup.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(entry).replace(/</g, '\\u003c'),
          }}
        />
      ))}
    </>
  );
}
```

Render it once per page, inside the page's server component:

```tsx
import { JsonLd } from '@/components/seo/JsonLd';
import { productJsonLd } from '@/lib/seo/jsonld';

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug(slug);
  return (
    <>
      <JsonLd data={productJsonLd(product, { locale, siteUrl: siteConfig.url })} />
      <main>{/* ... */}</main>
    </>
  );
}
```

### 4.2 Product

```ts
// src/lib/seo/jsonld.ts
export type ProductInput = {
  id: string;
  name: string;
  description: string;
  sku: string;
  slug: string;
  imageUrls: string[];
  priceMinor: number;
  currency: string;
  inStock: boolean;
  availability?: 'InStock' | 'OutOfStock' | 'PreOrder' | 'BackOrder';
  brandName: string;
  rating: { average: number; count: number } | null; // null when no real reviews exist
  url: string;
};

export function productJsonLd(product: ProductInput, opts: { locale: string; siteUrl: string }) {
  const availability = product.availability ?? (product.inStock ? 'InStock' : 'OutOfStock');

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${opts.siteUrl}${opts.locale === 'en' ? '/en' : '/bn'}/products/${product.slug}`,
    name: product.name,
    description: product.description,
    sku: product.sku,
    image: product.imageUrls,
    url: product.url,
    brand: { '@type': 'Brand', name: product.brandName },
    offers: {
      '@type': 'Offer',
      url: product.url,
      priceCurrency: product.currency,
      price: (product.priceMinor / 100).toFixed(2),
      availability: `https://schema.org/${availability}`,
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: product.brandName },
    },
  };

  // Only emit aggregateRating when real, persisted reviews back it.
  if (product.rating && product.rating.count > 0 && product.rating.average > 0) {
    data.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating.average.toFixed(1),
      reviewCount: product.rating.count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return data;
}
```

The rating rule, stated plainly:

- `aggregateRating` is emitted **only** when a query returns real review rows, e.g.
  `SELECT round(avg(rating)::numeric, 1) AS average, count(*) AS count FROM reviews WHERE product_id = $1 AND status = 'published'`.
- If the query returns zero rows, the field is **absent**. Never emit
  `aggregateRating: { ratingValue: 4.8, reviewCount: 0 }` and never substitute a sample value.
- Never invent `review` items to populate a rating. A `Review` node requires a real author
  display name, a real review body, and a real date.

### 4.3 BreadcrumbList

```ts
export function breadcrumbJsonLd(items: Array<{ name: string; href: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.href,
    })),
  };
}
```

The visible breadcrumb navigation must exist on the page and match the JSON-LD exactly —
same labels, same order, same URLs.

### 4.4 Organization and WebSite

```ts
export function organizationJsonLd(input: {
  name: string;
  url: string;
  logoUrl: string;
  sameAs?: string[];
  contactPoint?: { telephone: string; contactType: string; areaServed: string; availableLanguage: string[] };
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${input.url}/#organization`,
    name: input.name,
    url: input.url,
    logo: input.logoUrl,
    ...(input.sameAs?.length ? { sameAs: input.sameAs } : {}),
    ...(input.contactPoint
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: input.contactPoint.telephone,
            contactType: input.contactPoint.contactType,
            areaServed: input.contactPoint.areaServed,
            availableLanguage: input.contactPoint.availableLanguage,
          },
        }
      : {}),
  };
}

export function websiteJsonLd(input: {
  name: string;
  url: string;
  inLanguage: string;
  searchPath: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${input.url}/#website`,
    name: input.name,
    url: input.url,
    inLanguage: input.inLanguage,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${input.url}${input.searchPath}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}
```

Only include `SearchAction` when the site actually has a working search endpoint that returns
results for the query parameter. If search is not implemented, omit `potentialAction`.

### 4.5 LocalBusiness (retail, restaurant, showroom)

```ts
export function localBusinessJsonLd(input: {
  name: string;
  url: string;
  imageUrl?: string;
  telephone?: string;
  priceRange?: string;
  address: { streetAddress: string; addressLocality: string; addressRegion?: string; postalCode?: string; addressCountry: string };
  geo?: { latitude: number; longitude: number };
  openingHours?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${input.url}/#localbusiness`,
    name: input.name,
    url: input.url,
    ...(input.imageUrl ? { image: input.imageUrl } : {}),
    ...(input.telephone ? { telephone: input.telephone } : {}),
    ...(input.priceRange ? { priceRange: input.priceRange } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: input.address.streetAddress,
      addressLocality: input.address.addressLocality,
      ...(input.address.addressRegion ? { addressRegion: input.address.addressRegion } : {}),
      ...(input.address.postalCode ? { postalCode: input.address.postalCode } : {}),
      addressCountry: input.address.addressCountry,
    },
    ...(input.geo
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: input.geo.latitude,
            longitude: input.geo.longitude,
          },
        }
      : {}),
    ...(input.openingHours ? { openingHours: input.openingHours } : {}),
  };
}
```

`LocalBusiness` requires a **real** postal address and, if included, real coordinates. A
placeholder street address or an approximate pin from the city centre is fabricated data.
If the address is unknown, omit the whole `LocalBusiness` node — do not emit a partial one.

### 4.6 FAQPage (only for content visible on the page)

```ts
export function faqJsonLd(items: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
```

Requirements:

- Every question and answer must be rendered as visible text on the same page, in the same
  order. A `FAQPage` node whose answers are not on the page is a manual action risk.
- Do not add FAQ schema for content that is only in an accordion collapsed by default — it
  must be reachable and rendered in the DOM.
- For a commerce site, do not build FAQ pages out of invented questions. Use the questions
  support actually receives, or the ones the user supplied.

### 4.7 Article (blog)

```ts
export function articleJsonLd(input: {
  headline: string;
  description: string;
  imageUrl: string;
  url: string;
  datePublished: string;
  dateModified: string;
  authorName: string;
  publisherName: string;
  publisherLogoUrl: string;
  locale: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    image: [input.imageUrl],
    url: input.url,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    inLanguage: input.locale,
    author: { '@type': 'Person', name: input.authorName },
    publisher: {
      '@type': 'Organization',
      name: input.publisherName,
      logo: { '@type': 'ImageObject', url: input.publisherLogoUrl },
    },
  };
}
```

The author name must be a real person or a clearly attributed house account (for example
"Brand Editorial Team"). Do not attribute an article to a person who did not write it.

### 4.8 Validate the output

Paste the rendered JSON-LD into the Schema.org validator, or validate locally:

```bash
# list every JSON-LD block the server renders for a page
curl -s https://your-domain.example/en/products/olive-runner | grep -o '<script type="application/ld+json">.*</script>' | head -20
```

A structured-data error on a page is a release blocker for that page, not a backlog item.

---

## 5. Semantic and technical SEO

### 5.1 Heading hierarchy

- Exactly one `<h1>` per page, and it is the page's visible subject — not a logo, not a
  marketing slogan repeated from the header.
- Heading levels descend without skipping: `h1` → `h2` → `h3`. A card grid of products uses
  `h3` under a section `h2`; the card title is not `h2`.
- Do not use heading levels for styling. If a heading looks wrong, change the CSS.
- Heading text must read as a heading when read alone, out of context: "Running shoes" is a
  heading; "Learn more" is not.

```tsx
// src/app/[locale]/shop/page.tsx
export default function ShopPage() {
  return (
    <main>
      <h1>All footwear</h1>
      <section aria-labelledby="category-heading">
        <h2 id="category-heading">Categories</h2>
        <ul>{/* ... */}</ul>
      </section>
      <section aria-labelledby="results-heading">
        <h2 id="results-heading">Products</h2>
        {/* product cards use h3 for their names */}
      </section>
    </main>
  );
}
```

### 5.2 Internal linking

- Every indexable page links to at least two other indexable pages with descriptive anchor
  text. A catalogue page with no outbound links is a dead end.
- Anchor text describes the destination ("olive running shoe"), never "click here" or "read
  more".
- Link depth matters: a product buried five clicks from the home page is crawled less often.
  Keep the main categories reachable from the home page in one click.
- Use `<Link href>` from `next/link` for internal navigation so the client router and
  prefetching work; use plain `<a>` for links to external sites.

### 5.3 Image alt text policy

| Image type | `alt` value |
| --- | --- |
| Product photo | The product name plus the distinguishing detail the photo shows: `"Olive suede running shoe, side view"`. |
| Editorial/hero image | What it depicts: `"Worker stitching a leather upper in the workshop"`. |
| Decorative (background, spacer, icon next to a text label) | `alt=""` and `aria-hidden="true"` if the surrounding text already conveys the meaning. |
| Logo in the header that is already inside a link with text | `alt=""` — the link's accessible name comes from its text. |
| Image with no information at all | `alt=""` — never omit the attribute entirely. |

Rules:

- Never start alt text with "image of" or "picture of"; screen readers already announce the
  role.
- Never stuff keywords. Alt text describes the image for a person who cannot see it.
- An image that conveys information must also have its meaning available in text somewhere
  nearby; alt text is not a substitute for a caption.

```tsx
// src/components/catalog/ProductCard.tsx
import Image from 'next/image';

<Image
  src={product.heroImagePath}
  alt={`${product.name} — ${product.heroImageAlt}`}
  width={640}
  height={800}
  sizes="(min-width: 1280px) 320px, (min-width: 768px) 33vw, 100vw"
/>
```

### 5.4 URL design

- Lowercase, hyphen-separated, human readable: `/en/products/olive-running-shoe`.
- No session ids, no timestamps, no UUIDs in public URLs, no uppercase, no underscores, no
  query strings that carry state.
- Keep the URL stable when the display name changes: changing a product title must not
  change its slug, or every external link breaks.
- A URL change requires a permanent redirect from the old path to the new one (see 5.7).
- Structure categories as a single segment (`/en/shop/trainers`) rather than nested paths
  unless the taxonomy genuinely has depth.

### 5.5 Structured data must match visible content

Google compares structured data against the rendered page. A price in JSON-LD that differs
from the displayed price, or an availability that says `InStock` while the button says
"Sold out", is a defect. Derive both the JSON-LD and the visible UI from the same
server-computed values in the same render.

### 5.6 Duplicate content and faceted navigation

- Facet combinations produce the same products in a different order → `noindex, follow`
  plus a canonical to the base category.
- The base category page must contain the full canonical set of products, not just page 1.
  If page 1 shows 24 of 300 products, the other 276 are only reachable via pagination.
- Do not build near-duplicate landing pages for colour/size combinations. If the business
  genuinely needs them as indexable pages, each needs unique copy, unique canonical, and
  real products — otherwise they stay `noindex`.

### 5.7 Redirects

- One hop maximum. Redirect chains lose link equity and slow crawling.
- `308` (permanent, method-preserving) for a moved page. `307` for a temporary change.
- Keep the destination's canonical self-referencing.
- Implement redirects in `next.config.ts` for static paths and in middleware for dynamic
  ones. Do not rely on a database-driven redirect table for permanent moves without a
  migration that also removes the old rule.

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/en/products/old-olive-shoe', destination: '/en/products/olive-running-shoe', permanent: true },
      { source: '/en/shop-:category', destination: '/en/shop/:category', permanent: true },
    ];
  },
};

export default nextConfig;
```

### 5.8 404 and soft-404 handling

- A missing product must return HTTP 404, not 200 with an "not found" message. A soft 404
  wastes crawl budget and gets indexed as a thin page.
- Render `src/app/not-found.tsx` with a heading, a short explanation, and links to the
  home page and the main categories.
- Add `export const dynamic = 'force-static'` to `not-found.tsx` so the framework can serve
  it as a static asset.

```tsx
// src/app/not-found.tsx
import Link from 'next/link';

export const dynamic = 'force-static';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24 text-center">
      <h1>Page not found</h1>
      <p>The page you requested does not exist or has been moved.</p>
      <nav className="mt-8 flex justify-center gap-4">
        <Link href="/">Back to home</Link>
        <Link href="/en/shop">Browse the shop</Link>
      </nav>
    </main>
  );
}
```

Verify the status code, not the body:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://your-domain.example/en/products/does-not-exist
# expected: 404
```

---

## 6. Performance-adjacent SEO

- Core Web Vitals are a ranking input. The current thresholds are LCP ≤ 2.5 s, INP ≤ 200 ms,
  and CLS ≤ 0.1, measured at the 75th percentile of real user traffic. Confirm the current
  published thresholds at `web.dev/articles/vitals` before quoting them in a report, and
  implement the measurement collection described in
  `references/accessibility-and-performance.md`.
- The strongest SEO lever is usually crawl efficiency and render speed, not keyword stuffing.
  Slow pages are crawled less often.
- **JavaScript-rendered content must be crawlable.** The App Router renders on the server by
  default, which is the correct baseline. Content that exists only after client-side
  hydration risks being indexed incompletely.

Verify that the initial HTML contains the content and the links:

```bash
curl -s https://your-domain.example/en/shop > "$env:TEMP\shop.html"
# the product names must be present in the served HTML, not only after hydration
Select-String -Path "$env:TEMP\shop.html" -Pattern 'Olive running shoe' -Quiet
```

Practical rules:

- Do not gate indexable content behind an interaction, a cookie banner, or a client-only
  effect. A cookie-consent overlay that hides the whole page from crawlers is a crawler
  mistake; render the page and layer the overlay on top.
- Do not lazy-load above-the-fold content, and do not lazy-load the H1 or the main product
  list.
- Every image has explicit dimensions or a `fill` container with an aspect ratio, so CLS
  stays near zero.
- Prefer server components. The less JavaScript a crawler must execute, the fewer rendering
  differences it will see.

---

## 7. Content rules

### 7.1 Content must match the real business category

The generated site must describe the business the user asked for. A prompt of "Build a
premium shoe-selling website" produces footwear, sizing, materials, and delivery — not
generic "solutions", "innovation", or "empowerment" filler copied from a template.

Check the content type before publishing:

- Product copy names materials, closure type, and use case that the product record actually
  carries.
- Copy must not describe a service, guarantee, or feature the database has no field for.
- If the catalogue rows lack the material attribute, the copy must not invent "full-grain
  leather" — either add the attribute to the schema and let the user fill it, or write copy
  that avoids the claim.

### 7.2 Never fabricate

Forbidden in any shipped content, in any locale:

| Category | Example of what must never appear without a real source |
| --- | --- |
| Ratings / review counts | "Rated 4.9 out of 5 by 200+ customers" with no reviews table behind it |
| Testimonials | Named customer quotes with no real customer record |
| Certifications | "ISO certified", "FDA approved", "certified by" anything, with no certificate |
| Awards | "Award-winning", "#1 brand", "best of year" |
| Business facts | A street address, phone number, or company registration that was not supplied |
| Guarantees | "Free returns for 30 days" when the returns policy was never defined |
| Scarcity | "Only 3 left!" when stock is not tracked, or "Selling fast — 50 bought today" |
| Author identity | A named author who did not write the article |

If a section would need fabricated data to exist, the section is either omitted or built
from real records. A site with fewer honest sections is complete; a site with invented
sections is defective.

### 7.3 Placeholder content: development vs production

Placeholder content is allowed in development builds and forbidden in production builds.
Implement it so the switch is mechanical and checkable.

```ts
// src/content/demo-content.ts
export const DEMO_SENTINEL = 'DEMO-PLACEHOLDER-CONTENT';

export const demoCustomerNames = ['A. Customer', 'R. Customer', 'S. Customer'];

export const demoTestimonials = [
  {
    name: 'A. Customer',
    quote: 'Demo review text shown only in non-production builds.',
  },
];
```

```ts
// src/lib/content/demo.ts
export const isDemoBuild = process.env.NODE_ENV !== 'production';

export function demoContent<T>(value: T): T | null {
  return isDemoBuild ? value : null;
}
```

Rules:

- Demo content lives in exactly one module (`src/content/demo-content.ts`) and is only
  imported from server components. It must never be imported by a client component, or it
  will be bundled into the client payload.
- Production renders `null` for any demo section and shows nothing in its place.
- A visible banner marks non-production builds so a reviewer is never confused:

```tsx
// src/components/demo/DemoBanner.tsx
import { isDemoBuild } from '@/lib/content/demo';

export function DemoBanner() {
  if (!isDemoBuild) return null;
  return (
    <div role="status" className="bg-amber-100 px-4 py-2 text-sm text-amber-900">
      Non-production build — placeholder content is visible in this environment.
    </div>
  );
}
```

- Enforce it in CI by grepping the **built client bundle** for the sentinel. The bracket
  form keeps this document from matching itself:

```bash
# POSIX shell
grep -rn "DEMO-PLACEHOLDER[-]CONTENT" .next/static && echo "FAIL: demo content shipped to client" || echo "OK: no demo content in client bundle"

# Windows PowerShell
Select-String -Path ".next\static\*" -Pattern "DEMO-PLACEHOLDER-CONTENT" -List -ErrorAction SilentlyContinue
```

### 7.4 Images and media

- Product imagery must come from the uploaded assets or a licensed source recorded in the
  content table. Never hotlink a random image from a search engine.
- Every image has a permanent, owned URL. A third-party hotlink that breaks silently
  produces a broken product page.
- Store the alt text alongside the asset in the media table, so it is part of the content
  record rather than hardcoded in the component.

---

## 8. Locale, language, and region

The reference implementation is Bengali-first with an English translation.

### 8.1 Route structure and the `lang` attribute

```
src/app/[locale]/...
```

The `[locale]` segment sits **above** the route groups defined in
`references/backend-architecture.md`, so the two compose rather than conflict:

```
src/app/[locale]/(storefront)/products/[slug]/page.tsx
src/app/[locale]/(account)/orders/page.tsx
src/app/[locale]/(admin)/orders/page.tsx
```

A route group is invisible in the URL, so `(storefront)` adds no path segment — the
public URL of the first file above is `/en/products/<slug>`. Keep `[locale]` as the
outermost segment so every route inherits the `lang` attribute and the locale alternates
from one layout.

```tsx
// src/app/[locale]/layout.tsx
import { notFound } from 'next/navigation';

export const locales = ['bn', 'en'] as const;
export type Locale = (typeof locales)[number];

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!locales.includes(locale as Locale)) notFound();

  // Bengali and English are left-to-right; `dir` is set explicitly so an RTL locale can be
  // added later without touching every layout.
  return (
    <html lang={locale} dir="ltr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
```

- `lang` must be a valid BCP 47 tag. Use `bn` / `en` on the element; use the regional form
  (`bn-BD`, `en-US`) in `hreflang` and Open Graph `locale` values.
- Set `dir` explicitly on `<html>` even for LTR locales.
- The `x-default` alternate points at the English tree, because it is the language most
  visitors of the default audience can read.

### 8.2 `hreflang`

- Every page must have reciprocal `hreflang` entries: if `/en/x` links to `/bn/x`, then
  `/bn/x` must link back to `/en/x`.
- Include `x-default` exactly once.
- Do not mix `hreflang` with `og:locale` semantics: `og:locale` uses `en_US` / `bn_BD`,
  `hreflang` uses `en-US` / `bn-BD`.
- Implement it in one place — `generateMetadata` — so every route inherits it:

```ts
export function localeAlternates(pathWithoutLocale: string) {
  return {
    canonical: `/en${pathWithoutLocale}`,
    languages: {
      'en-US': `/en${pathWithoutLocale}`,
      'bn-BD': `/bn${pathWithoutLocale}`,
      'x-default': `/en${pathWithoutLocale}`,
    },
  };
}
```

### 8.3 Per-locale pricing

Price is a per-locale, per-currency record — never a client-side conversion.

```sql
-- supabase/migrations/<timestamp>_prices.sql
create table if not exists public.prices (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  locale text not null check (locale in ('bn', 'en')),
  currency text not null,
  amount_minor integer not null check (amount_minor >= 0),
  unique (product_id, locale, currency)
);

alter table public.prices enable row level security;

create policy "prices are publicly readable"
  on public.prices for select
  using (true);
```

```ts
// src/lib/money.ts
export type Money = { amountMinor: number; currency: string };

export function formatMoney(money: Money, locale: string): string {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
    style: 'currency',
    currency: money.currency,
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(money.amountMinor / 100);
}
```

Rules:

- Store money as an integer number of minor units plus a currency code. Never store a float.
- Format with `Intl.NumberFormat`, never by string concatenation.
- The price shown on the product card, the price in the cart, the price in JSON-LD, and the
  amount charged at checkout must all come from the same server-side price record.
- A currency conversion rate is a business fact. If no rate table exists, the site shows the
  price in the single stored currency and does not convert.

### 8.4 RTL readiness (forward compatibility)

The current locales are LTR. Prepare for RTL without adding an RTL locale:

- Use CSS logical properties instead of physical ones: `margin-inline-start` rather than
  `margin-left`. In Tailwind, use the logical utilities `ms-*`, `me-*`, `ps-*`, `pe-*`,
  `start-*`, `end-*`, and `text-start` / `text-end`.
- Use `border-s` / `border-e` rather than `border-l` / `border-r`.
- Do not hardcode icon direction with a rotation; use `rtl:rotate-180` on directional icons
  such as a chevron.
- Set `dir` on `<html>` and let the browser handle the rest.
- Test the flip locally by temporarily rendering `dir="rtl"` on `<html>` in a development
  build and walking the main flows. A layout that survives the flip without code changes is
  ready for an RTL locale.

---

## 9. Per-route SEO checklist

Print this table into the working notes for the project and fill every column. A row that
cannot be filled is a blocker, not a blank to skip.

| Route | Index? | Canonical | Title | Description source | OG image | Structured data | Redirects in | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | yes | `/` | template applied | `siteConfig.description` | `app/opengraph-image.tsx` | `WebSite`, `Organization` | — | locale redirect to `/en` |
| `/[locale]` | yes | `/en`, `/bn` | "Premium footwear" | `siteConfig.description` | root OG | `WebSite`, `Organization` | `/` → `/en` | one `<h1>` only |
| `/[locale]/shop` | yes | `/[locale]/shop` | "All footwear" | category meta table | root OG | `BreadcrumbList` | legacy `/shop` paths | pager links crawlable |
| `/[locale]/shop/[category]` | yes | same | category name | category `meta_description` column | root OG | `BreadcrumbList` | old category slugs | unique per category |
| `/[locale]/products/[slug]` | yes | same | product name | product `seo_description` | product OG | `Product` (+ `BreadcrumbList`) | renamed slugs | rating only if reviews exist |
| `/[locale]/search` | no, follow | `/[locale]/search` | "Search" | none | — | — | — | `noindex` in robots metadata |
| `/[locale]/blog/[slug]` | yes | same | article headline | article excerpt | article OG | `Article`, `BreadcrumbList` | — | real author + dates |
| `/[locale]/faq` | yes | same | "Frequently asked questions" | real questions | root OG | `FAQPage` | — | answers visible on page |
| `/[locale]/contact` | yes | same | "Contact" | site contact copy | root OG | `LocalBusiness` (real address only) | — | omit node if no address |
| `/[locale]/about` | yes | same | "About" | about copy | root OG | `Organization` | — | no invented history dates |
| `/[locale]/login` | no, nofollow | same | "Sign in" | none | — | — | — | private |
| `/[locale]/account/*` | no, nofollow | same | account pages | none | — | — | — | private |
| `/[locale]/checkout/*` | no, nofollow | same | "Checkout" | none | — | — | — | private |
| `/[locale]/admin/*` | no, nofollow | same | admin pages | none | — | — | — | private, robots.txt disallow |
| `/api/*` | no | — | — | — | — | — | — | never in sitemap |
| `/404` | no | — | "Page not found" | none | — | — | — | must return 404 status |

Final sweep before release:

```bash
# every page that claims to be indexable must be crawlable and must self-canonicalize
curl -s https://your-domain.example/en/shop | grep -o '<link rel="canonical"[^>]*>'
curl -s https://your-domain.example/robots.txt
curl -s https://your-domain.example/sitemap.xml | head -40

# search for structured data that would be dishonest
grep -rn "aggregateRating" src/            # each hit must be backed by a real reviews query
grep -rn "reviewCount" src/                # same rule
grep -rn "priceCurrency" src/lib/seo       # price must be server-computed
```

Record the results of these commands in the completion report described in
`references/acceptance-criteria.md`. If a command cannot be run (no deployed domain yet),
state that explicitly in the report rather than reporting a pass.
