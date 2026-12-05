import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ListingArt } from '@/components/ListingArt';
import { MakerCard } from '@/components/MakerCard';
import { getMakerBySlug, listListings } from '@/lib/catalog';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const maker = await getMakerBySlug(slug);
  if (!maker) return { title: 'Maker not found' };
  return { title: maker.shop_name, description: maker.practice };
}

export default async function MakerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const maker = await getMakerBySlug(slug);
  if (!maker) notFound();

  const listings = await listListings({ maker: slug });

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">{maker.category}</p>
      <h1 className="mk-display mt-4">{maker.shop_name}</h1>

      <div className="mk-panel mt-8 p-6">
        <MakerCard
          shopName={maker.shop_name}
          makerSlug={maker.slug}
          practice={maker.practice}
          location={maker.location}
          accent={maker.accent}
          size="large"
        />
        <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
          Platform fee 12%, charged on each line of an order.
        </p>
      </div>

      <h2 className="mk-eyebrow mt-14">From this workshop</h2>
      {listings.length === 0 ? (
        <p className="mt-4 text-[var(--color-ink-muted)]">Nothing published right now.</p>
      ) : (
        <div className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing) => (
            <article key={listing.id} className="mk-panel">
              <Link href={`/listings/${listing.slug}`}>
                <ListingArt
                  seed={listing.seed}
                  alt={`Generated abstract artwork for ${listing.title}`}
                  ratio={1}
                />
                <div className="p-4">
                  <p className="mk-price">£{(listing.price_cents / 100).toFixed(0)}</p>
                  <h3 className="mt-1 text-lg">{listing.title}</h3>
                  <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                    ready in {listing.lead_time_days} days
                  </p>
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
