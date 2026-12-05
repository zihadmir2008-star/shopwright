import Link from 'next/link';
import { ListingArt } from '@/components/ListingArt';
import { MakerCard } from '@/components/MakerCard';
import { getSettings, listListings, listMakers } from '@/lib/catalog';

export default async function HomePage() {
  const [settings, listings, makers] = await Promise.all([
    getSettings(),
    listListings(),
    listMakers(),
  ]);

  const featured = listings.slice(0, 4);

  return (
    <>
      <section className="mk-container pt-16 md:pt-24">
        <p className="mk-eyebrow">{settings.marketplace_tagline}</p>
        <h1 className="mk-display mt-6 max-w-3xl">
          Objects made by people you can name.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-[var(--color-ink-body)]">
          One basket, many makers, one payment. Every listing carries the maker&rsquo;s name, their
          workshop and their terms, and the platform fee is on the line before you pay.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/discover" className="mk-button mk-button-platform">
            Browse the listings
          </Link>
          <Link href="/sell" className="mk-button mk-button-ghost">
            Sell your work
          </Link>
        </div>
      </section>

      <section className="mk-container mt-20" aria-labelledby="makers">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="makers" className="mk-eyebrow">
            The makers
          </h2>
          <Link href="/makers" className="text-sm text-[var(--color-platform)] hover:underline">
            All makers
          </Link>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {makers.map((maker) => (
            <div key={maker.id} className="mk-panel p-5">
              <MakerCard
                shopName={maker.shop_name}
                makerSlug={maker.slug}
                practice={maker.practice}
                location={maker.location}
                accent={maker.accent}
                size="large"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="mk-container mt-20" aria-labelledby="selected">
        <h2 id="selected" className="mk-eyebrow">
          Recently listed
        </h2>

        {/* An uneven editorial rhythm, not a uniform four-up product grid. */}
        <div className="mt-6 grid gap-x-8 gap-y-12 md:grid-cols-12">
          {featured.map((listing, index) => (
            <article
              key={listing.id}
              className={[
                index % 3 === 0 ? 'md:col-span-7' : 'md:col-span-5',
                index % 3 === 2 ? 'md:col-start-8' : '',
              ].join(' ')}
            >
              <Link href={`/listings/${listing.slug}`} className="group block">
                <ListingArt
                  seed={listing.seed}
                  alt={`Generated abstract artwork for ${listing.title}`}
                  ratio={index % 3 === 0 ? 4 / 3 : 1}
                  className="transition-transform duration-300 group-hover:scale-[1.012]"
                />
                <div className="mt-4">
                  <p className="mk-price">£{(listing.price_cents / 100).toFixed(0)}</p>
                  <h3 className="mt-1 text-xl">{listing.title}</h3>
                  <div className="mt-2">
                    <MakerCard
                      shopName={listing.shop_name}
                      makerSlug={listing.maker_slug}
                      location={listing.location}
                      accent={listing.accent}
                    />
                  </div>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="mk-container mt-24">
        <div className="mk-panel grid gap-6 p-8 md:grid-cols-3">
          <div>
            <p className="mk-eyebrow">One payment</p>
            <p className="mt-2 text-sm">
              You pay once. The platform allocates your payment across the makers in your basket.
            </p>
          </div>
          <div>
            <p className="mk-eyebrow">Shipping per maker</p>
            <p className="mt-2 text-sm">
              Makers ship independently, so shipping is charged per maker and shown as a breakdown.
            </p>
          </div>
          <div>
            <p className="mk-eyebrow">Fees, plainly</p>
            <p className="mt-2 text-sm">{settings.commission_note}</p>
          </div>
        </div>
      </section>
    </>
  );
}
