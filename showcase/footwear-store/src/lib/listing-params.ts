import type { SortKey } from './catalog';
import type { ListingParams } from '@/components/product-listing';

const SORT_KEYS: SortKey[] = ['featured', 'newest', 'price-asc', 'price-desc', 'rating', 'name'];

function list(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value.join(',') : value;
  return raw
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function num(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === '') return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Turns Next.js `searchParams` into the typed listing parameters. */
export function parseListingParams(
  searchParams: Record<string, string | string[] | undefined>,
): ListingParams {
  const sort = Array.isArray(searchParams.sort) ? searchParams.sort[0] : searchParams.sort;
  const page = num(searchParams.page);

  return {
    q: (Array.isArray(searchParams.q) ? searchParams.q[0] : searchParams.q)?.trim() || undefined,
    category:
      (Array.isArray(searchParams.category) ? searchParams.category[0] : searchParams.category) ??
      undefined,
    collection:
      (Array.isArray(searchParams.collection)
        ? searchParams.collection[0]
        : searchParams.collection) ?? undefined,
    sizes: list(searchParams.sizes),
    colours: list(searchParams.colours),
    minPrice: num(searchParams.minPrice),
    maxPrice: num(searchParams.maxPrice),
    minRating: num(searchParams.minRating),
    inStockOnly: searchParams.inStockOnly === '1' || searchParams.inStockOnly === 'true',
    sort: sort && SORT_KEYS.includes(sort as SortKey) ? (sort as SortKey) : 'featured',
    page: page && page > 0 ? Math.floor(page) : 1,
  };
}
