import Link from 'next/link';
import { MakerCard } from '@/components/MakerCard';
import { listMakers } from '@/lib/catalog';

export const metadata = {
  title: 'Makers',
  description: 'The independent makers on the platform, with their practice and location.',
};

export default async function MakersPage() {
  const makers = await listMakers();

  return (
    <section className="mk-container pt-12">
      <p className="mk-eyebrow">Makers</p>
      <h1 className="mk-display mt-4">The people behind the things.</h1>

      <div className="mt-12 grid gap-8 md:grid-cols-2">
        {makers.map((maker) => (
          <div key={maker.id} className="mk-panel p-6">
            <MakerCard
              shopName={maker.shop_name}
              makerSlug={maker.slug}
              practice={maker.practice}
              location={maker.location}
              accent={maker.accent}
              size="large"
            />
            <p className="mt-4 text-sm text-[var(--color-ink-muted)]">
              {maker.category} · platform fee 12%
            </p>
            <Link
              href={`/makers/${maker.slug}`}
              className="mk-button mk-button-ghost mt-5"
            >
              See the workshop
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
