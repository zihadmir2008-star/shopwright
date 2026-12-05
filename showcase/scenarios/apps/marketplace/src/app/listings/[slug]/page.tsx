import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToCartButton } from '@/components/CartControls';
import { ListingArt } from '@/components/ListingArt';
import { MakerCard } from '@/components/MakerCard';
import { getListing, listImages } from '@/lib/catalog';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) return { title: 'Listing not found' };
  return { title: listing.title, description: listing.description.slice(0, 160) };
}

export default async function ListingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const listing = await getListing(slug);
  if (!listing) notFound();

  const images = await listImages(listing.id);

  return (
    <article className="mk-container pt-10">
      <Link href="/discover" className="mk-eyebrow hover:text-[var(--color-platform)]">
        ← Discover
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 grid gap-4 md:grid-cols-2">
          {images.map((image, index) => (
            <ListingArt
              key={image.id}
              seed={image.seed}
              alt={image.alt_text}
              ratio={index === 0 ? 4 / 3 : 1}
              className={index === 0 ? 'md:col-span-2' : undefined}
            />
          ))}
        </div>

        <div className="lg:col-span-5">
          <p className="mk-price text-3xl">£{(listing.price_cents / 100).toFixed(0)}</p>
          <h1 className="mt-3 text-3xl">{listing.title}</h1>
          <p className="mt-4 leading-relaxed">{listing.description}</p>

          <div className="mk-panel mt-6 p-5">
            <MakerCard
              shopName={listing.shop_name}
              makerSlug={listing.maker_slug}
              practice={listing.practice}
              location={listing.location}
              accent={listing.accent}
              size="large"
            />
            <dl className="mt-4 space-y-2 border-t border-[var(--color-line)] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Materials</dt>
                <dd>{listing.materials}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Lead time</dt>
                <dd>{listing.lead_time_days} days</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Platform fee</dt>
                <dd>12%, shown on the line</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6">
            <AddToCartButton listingId={listing.id} />
          </div>

          <p className="mt-6 text-sm text-[var(--color-ink-muted)]">
            Each maker ships independently, so shipping is charged per maker in your basket and
            shown as a breakdown before you pay.
          </p>
        </div>
      </div>
    </article>
  );
}
