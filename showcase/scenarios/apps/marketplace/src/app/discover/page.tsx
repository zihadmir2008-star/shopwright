import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingArt } from '@/components/ListingArt';
import { MakerCard } from '@/components/MakerCard';
import { listCrafts, listListings, listMakers } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Discover',
  description: 'Browse every published listing, filtered by craft, maker and price.',
};

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ craft?: string; maker?: string; max?: string }>;
}) {
  const params = await searchParams;
  const [listings, crafts, makers] = await Promise.all([
    listListings({
      craft: params.craft,
      maker: params.maker,
      maxPrice: params.max ? Number(params.max) : undefined,
    }),
    listCrafts(),
    listMakers(),
  ]);

  const chip = (label: string, href: string, active: boolean) => (
    <Link
      href={href}
      aria-pressed={active}
      className={[
        'mk-eyebrow border px-3 py-1.5 transition-colors duration-200',
        active
          ? 'border-[var(--color-platform)] bg-[var(--color-platform)] text-white'
          : 'border-[var(--color-line-strong)] text-[var(--color-ink-muted)] hover:border-[var(--color-platform)] hover:text-[var(--color-platform)]',
      ].join(' ')}
    >
      {label}
    </Link>
  );

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">Discover</p>
      <h1 className="mk-display mt-4">{listings.length} listings</h1>

      <nav aria-label="Filter by craft" className="mt-8 flex flex-wrap gap-2">
        {chip('All crafts', '/discover', !params.craft)}
        {crafts.map((craft) =>
          chip(craft, `/discover?craft=${encodeURIComponent(craft)}`, params.craft === craft),
        )}
      </nav>

      <nav aria-label="Filter by maker" className="mt-3 flex flex-wrap gap-2">
        {makers.map((maker) =>
          chip(
            maker.shop_name,
            `/discover?maker=${encodeURIComponent(maker.slug)}`,
            params.maker === maker.slug,
          ),
        )}
      </nav>

      {listings.length === 0 ? (
        <p className="mt-16 text-[var(--color-ink-muted)]">Nothing published under those filters.</p>
      ) : (
        <div className="mt-12 grid gap-x-8 gap-y-12 md:grid-cols-12">
          {listings.map((listing, index) => (
            <article
              key={listing.id}
              className={[
                index % 4 === 0 ? 'md:col-span-7' : 'md:col-span-5',
                index % 4 === 3 ? 'md:col-start-8' : '',
              ].join(' ')}
            >
              <Link href={`/listings/${listing.slug}`} className="group block">
                <ListingArt
                  seed={listing.seed}
                  alt={`Generated abstract artwork for ${listing.title}`}
                  ratio={index % 4 === 0 ? 4 / 3 : 1}
                  className="transition-transform duration-300 group-hover:scale-[1.012]"
                />
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <h2 className="text-xl">{listing.title}</h2>
                  <span className="mk-price">£{(listing.price_cents / 100).toFixed(0)}</span>
                </div>
                <div className="mt-2">
                  <MakerCard
                    shopName={listing.shop_name}
                    makerSlug={listing.maker_slug}
                    location={listing.location}
                    accent={listing.accent}
                  />
                </div>
                <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
                  {listing.craft} · ready in {listing.lead_time_days} days
                </p>
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
