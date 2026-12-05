import Link from 'next/link';
import { FilterBar, formatPrice } from '@/components/FilterBar';
import { PropertyArt } from '@/components/PropertyArt';
import { searchProperties, type Filters } from '@/lib/properties';

export const metadata = {
  title: 'Search properties',
  description:
    'Filter houses, apartments and land along the northern waterfront by price, size, type and area.',
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    minPrice?: string;
    maxPrice?: string;
    bedrooms?: string;
    bathrooms?: string;
    neighbourhood?: string;
    q?: string;
  }>;
}) {
  const params = await searchParams;

  const filters: Filters = {
    propertyType: params.type,
    minPrice: params.minPrice ? Number(params.minPrice) : undefined,
    maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
    bedrooms: params.bedrooms ? Number(params.bedrooms) : undefined,
    bathrooms: params.bathrooms ? Number(params.bathrooms) : undefined,
    neighbourhood: params.neighbourhood,
    q: params.q,
  };

  const result = await searchProperties(filters);

  return (
    <>
      <section className="re-container pt-14">
        <p className="re-eyebrow">Property along the northern waterfront</p>
        <h1 className="re-display mt-4 max-w-3xl">
          Find the house, the flat or the field you actually want.
        </h1>
        <p className="mt-5 max-w-xl text-[var(--color-ink-body)]">
          No carousel, no lifestyle filler. Filter first, then look.
        </p>
      </section>

      <section className="re-container mt-10 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <FilterBar
            filters={filters}
            counts={result}
            total={result.total}
          />
        </div>

        <div className="lg:col-span-8">
          {result.properties.length === 0 ? (
            <div className="re-card p-8">
              <h2 className="text-xl">Nothing matches that yet.</h2>
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                Widen the price band or clear a filter — the counts next to each filter show what is
                actually available.
              </p>
              <Link href="/" className="re-button re-button-ghost mt-5">
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {result.properties.map((property) => (
                <article key={property.id} className="re-card">
                  <Link href={`/properties/${property.slug}`} className="block">
                    <PropertyArt
                      seed={property.seed}
                      alt={`Generated abstract artwork for ${property.title}`}
                      ratio={16 / 10}
                    />
                    <div className="p-4">
                      <p className="re-price">{formatPrice(property.price_cents)}</p>
                      <h2 className="mt-1 text-lg">{property.title}</h2>
                      <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                        {property.address_line}, {property.neighbourhood}
                      </p>
                      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                        <span className="re-spec">
                          <strong>{property.bedrooms}</strong> beds
                        </span>
                        <span className="re-spec">
                          <strong>{property.bathrooms}</strong> baths
                        </span>
                        <span className="re-spec">
                          <strong>{property.area_sqft.toLocaleString()}</strong> sq ft
                        </span>
                      </p>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
