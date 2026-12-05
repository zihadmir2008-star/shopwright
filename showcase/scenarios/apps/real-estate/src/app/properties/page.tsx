import { FilterBar, formatPrice } from '@/components/FilterBar';
import { PropertyArt } from '@/components/PropertyArt';
import { searchProperties, type Filters, type Property } from '@/lib/properties';

export const metadata = {
  title: 'All properties',
  description: 'Every published property, with a filter bar that never leaves the page.',
};

/**
 * A schematic map panel.
 *
 * There is no map provider in this environment, so the map is a plotted
 * diagram rather than a real tile layer. The pins are positioned from the
 * listing's own coordinates, so the panel behaves like a map of the results
 * rather than decoration.
 */
function MapPanel({ properties }: { properties: Property[] }) {
  const lats = properties.map((property) => Number(property.latitude));
  const lngs = properties.map((property) => Number(property.longitude));
  const minLat = Math.min(...lats, 54.47);
  const maxLat = Math.max(...lats, 54.53);
  const minLng = Math.min(...lngs, -3.02);
  const maxLng = Math.max(...lngs, -2.92);

  return (
    <div className="re-map aspect-[4/5] w-full">
      <p className="absolute left-4 top-4 z-10 text-xs uppercase tracking-[0.18em] text-white/70">
        Schematic map
      </p>
      {properties.map((property) => {
        const lat = Number(property.latitude);
        const lng = Number(property.longitude);
        const left = ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * 82 + 6;
        const top = 88 - ((lat - minLat) / Math.max(0.0001, maxLat - minLat)) * 78;
        return (
          <span
            key={property.id}
            className="re-pin"
            style={{ left: `${left}%`, top: `${top}%` }}
            title={property.title}
          />
        );
      })}
      <p className="absolute bottom-4 left-4 right-4 text-xs text-white/60">
        Positions are plotted from the listing coordinates. No third-party map tiles are loaded.
      </p>
    </div>
  );
}

export default async function PropertiesPage({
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
    <section className="re-container pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="re-eyebrow">Every property</p>
          <h1 className="re-display mt-3">{result.total} available</h1>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <FilterBar filters={filters} counts={result} total={result.total} />
        </div>

        {/* Map and list sit side by side on a desktop and stack on a phone. */}
        <div className="lg:col-span-5 order-2 lg:order-1">
          {result.properties.length === 0 ? (
            <div className="re-card p-8">
              <h2 className="text-xl">Nothing matches that yet.</h2>
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                Clear a filter and try again.
              </p>
            </div>
          ) : (
            <ul className="grid gap-4">
              {result.properties.map((property) => (
                <li key={property.id} className="re-card flex gap-4 p-3">
                  <PropertyArt
                    seed={property.seed}
                    alt={`Generated abstract artwork for ${property.title}`}
                    className="w-32 shrink-0 rounded-md"
                    ratio={1}
                  />
                  <div className="min-w-0">
                    <p className="re-price">{formatPrice(property.price_cents)}</p>
                    <h2 className="mt-1 truncate text-base">{property.title}</h2>
                    <p className="truncate text-sm text-[var(--color-ink-muted)]">
                      {property.address_line}, {property.neighbourhood}
                    </p>
                    <p className="mt-2 flex gap-4">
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
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-4 order-1 lg:order-2">
          <MapPanel properties={result.properties} />
        </div>
      </div>
    </section>
  );
}
