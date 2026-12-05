import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PropertyArt } from '@/components/PropertyArt';
import { formatPrice } from '@/components/FilterBar';
import { getAgentBySlug, searchProperties } from '@/lib/properties';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const agent = await getAgentBySlug(slug);
  if (!agent) return { title: 'Agent not found' };
  return { title: agent.display_name, description: agent.title };
}

export default async function AgentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const agent = await getAgentBySlug(slug);
  if (!agent) notFound();

  // An agent's own page shows only the published listings they hold.
  const { properties } = await searchProperties({});

  return (
    <section className="re-container pt-12">
      <p className="re-eyebrow">{agent.title}</p>
      <h1 className="re-display mt-4">{agent.display_name}</h1>
      <p className="mt-3 max-w-xl">
        <a href={`tel:${agent.phone}`} className="hover:text-[var(--color-teal)]">
          {agent.phone}
        </a>
        <span className="mx-3 text-[var(--color-line-strong)]">|</span>
        <a href={`mailto:${agent.email}`} className="hover:text-[var(--color-teal)]">
          {agent.email}
        </a>
      </p>

      <h2 className="mt-12 text-xl">Published properties</h2>
      {properties.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
          Nothing published right now.
        </p>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <article key={property.id} className="re-card">
              <PropertyArt
                seed={property.seed}
                alt={`Generated abstract artwork for ${property.title}`}
                ratio={16 / 10}
              />
              <div className="p-4">
                <p className="re-price">{formatPrice(property.price_cents)}</p>
                <h3 className="mt-1 text-base">{property.title}</h3>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{property.neighbourhood}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
