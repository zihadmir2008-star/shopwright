import Link from 'next/link';
import type { Filters, SearchResult } from '@/lib/properties';

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

/**
 * The filter bar.
 *
 * Filter-first means the filters are the first thing on the page and they stay
 * visible while you scroll. They are links, not a form post: every state is a
 * URL, so a filtered search can be shared, bookmarked and sent to a colleague.
 *
 * The counts come from the same query that produced the result set.
 */
export function FilterBar({
  filters,
  counts,
  total,
}: {
  filters: Filters;
  counts: Pick<SearchResult, 'countsByType' | 'countsByNeighbourhood'>;
  total: number;
}) {
  const withParam = (key: string, value: string | number | undefined) => {
    const params = new URLSearchParams();
    if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
    if (filters.bedrooms !== undefined) params.set('bedrooms', String(filters.bedrooms));
    if (filters.bathrooms !== undefined) params.set('bathrooms', String(filters.bathrooms));
    if (filters.neighbourhood) params.set('neighbourhood', filters.neighbourhood);
    if (filters.q) params.set('q', filters.q);
    if (value !== undefined && value !== '') params.set(key, String(value));
    else params.delete(key);
    const query = params.toString();
    return query ? `?${query}` : '';
  };

  return (
    <div className="re-filter-bar">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="re-eyebrow">
          {total} {total === 1 ? 'property' : 'properties'} match
        </p>
        <Link href="/properties" className="text-xs text-[var(--color-teal)] hover:underline">
          Clear filters
        </Link>
      </div>

      <fieldset className="mt-4">
        <legend className="re-eyebrow">Type</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link
            href={withParam('type', undefined)}
            aria-pressed={!filters.propertyType}
            className="re-filter-chip"
          >
            All types
          </Link>
          {Object.entries(counts.countsByType).map(([type, count]) => (
            <Link
              key={type}
              href={withParam('type', type)}
              aria-pressed={filters.propertyType === type}
              className="re-filter-chip capitalize"
            >
              {type} <span className="opacity-60">{count}</span>
            </Link>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="re-eyebrow">Bedrooms</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[undefined, 1, 2, 3, 4].map((value) => (
            <Link
              key={String(value)}
              href={withParam('bedrooms', value)}
              aria-pressed={filters.bedrooms === value}
              className="re-filter-chip"
            >
              {value === undefined ? 'Any' : `${value}+`}
            </Link>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="re-eyebrow">Price</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { label: 'Under £1m', min: undefined, max: 100_000_000 },
            { label: '£1m – £2m', min: 100_000_000, max: 200_000_000 },
            { label: '£2m and over', min: 200_000_000, max: undefined },
          ].map((band) => {
            const params = new URLSearchParams();
            if (band.min !== undefined) params.set('minPrice', String(band.min));
            if (band.max !== undefined) params.set('maxPrice', String(band.max));
            if (filters.propertyType) params.set('type', filters.propertyType);
            if (filters.bedrooms !== undefined) params.set('bedrooms', String(filters.bedrooms));
            const query = params.toString();
            const active =
              filters.minPrice === band.min && filters.maxPrice === band.max;
            return (
              <Link
                key={band.label}
                href={query ? `?${query}` : ''}
                aria-pressed={active}
                className="re-filter-chip"
              >
                {band.label}
              </Link>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="re-eyebrow">Area</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href={withParam('neighbourhood', undefined)} aria-pressed={!filters.neighbourhood} className="re-filter-chip">
            Anywhere
          </Link>
          {Object.entries(counts.countsByNeighbourhood).map(([area, count]) => (
            <Link
              key={area}
              href={withParam('neighbourhood', area)}
              aria-pressed={filters.neighbourhood === area}
              className="re-filter-chip"
            >
              {area} <span className="opacity-60">{count}</span>
            </Link>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
