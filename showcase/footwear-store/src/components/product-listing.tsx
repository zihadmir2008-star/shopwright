import Link from 'next/link';
import { ProductCard } from './product-card';
import { formatMoney } from '@/lib/money';
import type { Facets, ProductSummary, SortKey } from '@/lib/catalog';

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Default sorting' },
  { value: 'newest', label: 'Sort by newest' },
  { value: 'price-asc', label: 'Sort by price: low to high' },
  { value: 'price-desc', label: 'Sort by price: high to low' },
  { value: 'rating', label: 'Sort by rating' },
  { value: 'name', label: 'Sort by name' },
];

export type ListingParams = {
  q?: string;
  category?: string;
  collection?: string;
  sizes?: string[];
  colours?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStockOnly?: boolean;
  sort?: SortKey;
  page?: number;
};

function buildHref(base: string, params: ListingParams, overrides: Record<string, unknown>) {
  const merged: Record<string, unknown> = {
    q: params.q,
    category: params.category,
    collection: params.collection,
    sizes: params.sizes?.join(','),
    colours: params.colours?.join(','),
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    minRating: params.minRating,
    inStockOnly: params.inStockOnly ? '1' : undefined,
    sort: params.sort && params.sort !== 'featured' ? params.sort : undefined,
    page: params.page && params.page > 1 ? String(params.page) : undefined,
    ...overrides,
  };

  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const qs = search.toString();
  return qs ? `${base}?${qs}` : base;
}

export function ListingToolbar({
  basePath,
  params,
  total,
  pages,
  page,
}: {
  basePath: string;
  params: ListingParams;
  total: number;
  pages: number;
  page: number;
}) {
  const activeSort = params.sort ?? 'featured';

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
      <p className="text-sm text-ink-muted">
        Showing <span className="font-semibold text-ink">{total}</span>{' '}
        {total === 1 ? 'product' : 'products'}
      </p>

      <form method="get" action={basePath} className="flex items-center gap-2">
        {params.q && <input type="hidden" name="q" value={params.q} />}
        {params.category && <input type="hidden" name="category" value={params.category} />}
        {params.collection && (
          <input type="hidden" name="collection" value={params.collection} />
        )}
        {params.sizes?.length && (
          <input type="hidden" name="sizes" value={params.sizes.join(',')} />
        )}
        {params.colours?.length && (
          <input type="hidden" name="colours" value={params.colours.join(',')} />
        )}
        {params.minPrice !== undefined && (
          <input type="hidden" name="minPrice" value={params.minPrice} />
        )}
        {params.maxPrice !== undefined && (
          <input type="hidden" name="maxPrice" value={params.maxPrice} />
        )}
        {params.minRating !== undefined && (
          <input type="hidden" name="minRating" value={params.minRating} />
        )}
        {params.inStockOnly && <input type="hidden" name="inStockOnly" value="1" />}
        <label htmlFor="sort" className="text-sm font-semibold text-ink">
          Sort
        </label>
        <select
          id="sort"
          name="sort"
          defaultValue={activeSort}
          className="h-[38px] border border-line bg-surface-raised px-3 text-[15px] text-ink"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-secondary btn-sm">
          Apply
        </button>
      </form>
    </div>
  );
}

export function FilterSidebar({
  basePath,
  params,
  facets,
  categories,
}: {
  basePath: string;
  params: ListingParams;
  facets: Facets;
  categories: { slug: string; name: string; count: number }[];
}) {
  const activeSizes = new Set(params.sizes ?? []);
  const activeColours = new Set(params.colours ?? []);

  return (
    <aside className="w-full shrink-0 lg:w-[280px]" aria-label="Product filters">
      <div className="space-y-8">
        {/* Categories ---------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Browse</h2>
          <ul className="space-y-1">
            <li>
              <Link
                href={buildHref(basePath, params, { category: undefined, page: undefined })}
                className={`block rounded-pill px-3 py-2 text-sm font-semibold transition-colors ${
                  !params.category
                    ? 'bg-ink text-ink-inverse'
                    : 'text-ink hover:bg-surface-sunken'
                }`}
              >
                All products
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={buildHref(basePath, params, {
                    category: c.slug,
                    page: undefined,
                  })}
                  className={`flex items-center justify-between rounded-pill px-3 py-2 text-sm font-semibold transition-colors ${
                    params.category === c.slug
                      ? 'bg-ink text-ink-inverse'
                      : 'text-ink hover:bg-surface-sunken'
                  }`}
                >
                  {c.name}
                  <span className="text-xs font-normal opacity-70">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Size ---------------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Size</h2>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => {
              const active = activeSizes.has(s.value);
              return (
                <Link
                  key={s.value}
                  href={buildHref(basePath, params, {
                    sizes: active
                      ? params.sizes?.filter((v) => v !== s.value)
                      : [...(params.sizes ?? []), s.value],
                    page: undefined,
                  })}
                  aria-pressed={active}
                  className={`inline-flex h-9 min-w-10 items-center justify-center rounded-pill border px-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-ink bg-ink text-ink-inverse'
                      : 'border-line text-ink hover:border-ink'
                  }`}
                >
                  {s.label}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Colour -------------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Colour</h2>
          <ul className="space-y-2.5">
            {facets.colours.map((c) => {
              const active = activeColours.has(c.value);
              return (
                <li key={c.value}>
                  <Link
                    href={buildHref(basePath, params, {
                      colours: active
                        ? params.colours?.filter((v) => v !== c.value)
                        : [...(params.colours ?? []), c.value],
                      page: undefined,
                    })}
                    aria-pressed={active}
                    className="flex items-center gap-2.5 text-sm font-semibold text-ink hover:text-accent"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-4 w-4 rounded-pill border ${
                        active ? 'border-ink ring-2 ring-accent ring-offset-1' : 'border-line'
                      }`}
                      style={{ background: c.hex ?? '#d6d3d1' }}
                    />
                    {c.label}
                    <span className="text-xs font-normal text-ink-muted">({c.count})</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Price --------------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Price</h2>
          <form method="get" action={basePath} className="space-y-3">
            {params.q && <input type="hidden" name="q" value={params.q} />}
            {params.category && <input type="hidden" name="category" value={params.category} />}
            {params.collection && (
              <input type="hidden" name="collection" value={params.collection} />
            )}
            {params.sizes?.length && (
              <input type="hidden" name="sizes" value={params.sizes.join(',')} />
            )}
            {params.colours?.length && (
              <input type="hidden" name="colours" value={params.colours.join(',')} />
            )}
            {params.sort && <input type="hidden" name="sort" value={params.sort} />}
            <div className="flex items-center gap-2">
              <label htmlFor="minPrice" className="sr-only">
                Minimum price
              </label>
              <input
                id="minPrice"
                name="minPrice"
                type="number"
                min={0}
                step={100}
                defaultValue={params.minPrice ?? ''}
                placeholder={String(facets.priceRange.min / 100)}
                className="field-input"
              />
              <span aria-hidden="true" className="text-ink-muted">
                –
              </span>
              <label htmlFor="maxPrice" className="sr-only">
                Maximum price
              </label>
              <input
                id="maxPrice"
                name="maxPrice"
                type="number"
                min={0}
                step={100}
                defaultValue={params.maxPrice ?? ''}
                placeholder={String(facets.priceRange.max / 100)}
                className="field-input"
              />
            </div>
            <button type="submit" className="btn btn-secondary btn-sm w-full">
              Apply price
            </button>
          </form>
          <p className="mt-2 text-xs text-ink-muted">
            Range {formatMoney(facets.priceRange.min)} – {formatMoney(facets.priceRange.max)}
          </p>
        </section>

        {/* Availability -------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Availability</h2>
          <Link
            href={buildHref(basePath, params, {
              inStockOnly: params.inStockOnly ? undefined : '1',
              page: undefined,
            })}
            aria-pressed={!!params.inStockOnly}
            className={`flex items-center justify-between rounded-pill border px-3 py-2 text-sm font-semibold transition-colors ${
              params.inStockOnly
                ? 'border-ink bg-ink text-ink-inverse'
                : 'border-line text-ink hover:border-ink'
            }`}
          >
            In stock only
            <span aria-hidden="true">✓</span>
          </Link>
        </section>

        {/* Rating -------------------------------------------------------------- */}
        <section>
          <h2 className="mb-4 font-display text-base font-bold text-ink">Rating</h2>
          <ul className="space-y-2">
            {[4, 3].map((min) => (
              <li key={min}>
                <Link
                  href={buildHref(basePath, params, {
                    minRating: params.minRating === min ? undefined : String(min),
                    page: undefined,
                  })}
                  aria-pressed={params.minRating === min}
                  className={`flex items-center justify-between rounded-pill border px-3 py-2 text-sm font-semibold transition-colors ${
                    params.minRating === min
                      ? 'border-ink bg-ink text-ink-inverse'
                      : 'border-line text-ink hover:border-ink'
                  }`}
                >
                  <span aria-hidden="true" className="tracking-tight text-accent-bright">
                    {'★'.repeat(min)}
                    <span className="text-ink-muted">{'★'.repeat(5 - min)}</span>
                  </span>
                  <span>&amp; up</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {hasActiveFilters(params) && (
          <Link href={basePath} className="btn btn-ghost btn-sm w-full">
            Clear all filters
          </Link>
        )}
      </div>
    </aside>
  );
}

export function hasActiveFilters(params: ListingParams): boolean {
  return Boolean(
    params.sizes?.length ||
      params.colours?.length ||
      params.minPrice !== undefined ||
      params.maxPrice !== undefined ||
      params.minRating !== undefined ||
      params.inStockOnly,
  );
}

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-20 text-center">
        <h2 className="font-display text-xl font-bold text-ink">Nothing matches those filters</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
          Try widening the size or price range, or clear the filters and start again.
        </p>
        <Link href="/shop" className="btn btn-secondary mt-6">
          Clear filters
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export function Pagination({
  basePath,
  params,
  page,
  pages,
}: {
  basePath: string;
  params: ListingParams;
  page: number;
  pages: number;
}) {
  if (pages <= 1) return null;

  const prev = buildHref(basePath, params, { page: page > 1 ? String(page - 1) : undefined });
  const next = buildHref(basePath, params, { page: page < pages ? String(page + 1) : undefined });

  return (
    <nav className="mt-14 flex items-center justify-between" aria-label="Pagination">
      {page > 1 ? (
        <Link href={prev} className="btn btn-secondary">
          ← Previous
        </Link>
      ) : (
        <span aria-hidden="true" className="btn btn-secondary opacity-40">
          ← Previous
        </span>
      )}

      <p className="text-sm text-ink-muted">
        Page <span className="font-semibold text-ink">{page}</span> of {pages}
      </p>

      {page < pages ? (
        <Link href={next} className="btn btn-secondary">
          Next →
        </Link>
      ) : (
        <span aria-hidden="true" className="btn btn-secondary opacity-40">
          Next →
        </span>
      )}
    </nav>
  );
}
