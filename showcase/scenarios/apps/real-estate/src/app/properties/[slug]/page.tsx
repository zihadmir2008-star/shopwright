import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PropertyArt } from '@/components/PropertyArt';
import { ViewingRequestForm } from '@/components/ViewingRequestForm';
import { formatPrice } from '@/components/FilterBar';
import { getAgentById, getProperty, listMedia } from '@/lib/properties';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const property = await getProperty(slug);
  if (!property) return { title: 'Property not found' };
  return {
    title: property.title,
    description: property.description.slice(0, 160),
    openGraph: { title: property.title, description: property.description.slice(0, 160) },
  };
}

export default async function PropertyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const property = await getProperty(slug);

  // An expired or draft listing does not resolve for the public, so it 404s
  // exactly like a listing that never existed.
  if (!property) notFound();

  const [media, agent] = await Promise.all([
    listMedia(property.id),
    getAgentById(property.agent_id),
  ]);

  return (
    <article className="re-container pt-10">
      <Link
        href="/properties"
        className="re-eyebrow transition-colors duration-150 hover:text-[var(--color-teal)]"
      >
        ← All properties
      </Link>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {media.map((item) => (
          <PropertyArt
            key={item.id}
            seed={item.seed}
            alt={item.alt_text}
            ratio={16 / 10}
            className={item.position === 0 ? 'md:col-span-2' : undefined}
          />
        ))}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="re-eyebrow">{property.neighbourhood}</p>
          <h1 className="re-display mt-3">{property.title}</h1>
          <p className="mt-2 text-[var(--color-ink-muted)]">
            {property.address_line}, {property.city}
          </p>

          <p className="mt-7 flex flex-wrap items-baseline gap-x-8 gap-y-3">
            <span className="font-[family-name:var(--font-display)] text-4xl text-[var(--color-ink)]">
              {formatPrice(property.price_cents)}
            </span>
            <span className="re-spec">
              <strong>{property.bedrooms}</strong> bedrooms
            </span>
            <span className="re-spec">
              <strong>{property.bathrooms}</strong> bathrooms
            </span>
            <span className="re-spec">
              <strong>{property.area_sqft.toLocaleString()}</strong> sq ft
            </span>
            <span className="re-spec capitalize">
              <strong>{property.property_type}</strong>
            </span>
          </p>

          <p className="mt-7 max-w-2xl leading-relaxed">{property.description}</p>

          <h2 className="mt-10 text-xl">What it has</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {property.features.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-2 text-sm text-[var(--color-ink-body)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-teal)]" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>

          <div className="re-card mt-10 p-5">
            <h2 className="text-lg">Floor plan and particulars</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              A floor plan, the title register and the full particulars are sent with the viewing
              request. Nothing is downloaded automatically.
            </p>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="re-card p-5">
            <h2 className="text-xl">Request a viewing</h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
              No account and no deposit. {agent?.display_name} will call you back.
            </p>
            <div className="mt-5">
              <ViewingRequestForm propertyId={property.id} propertyTitle={property.title} />
            </div>
          </div>

          {agent ? (
            <div className="re-card mt-5 p-5">
              <p className="re-eyebrow">Listing agent</p>
              <h2 className="mt-2 text-lg">{agent.display_name}</h2>
              <p className="text-sm text-[var(--color-ink-muted)]">{agent.title}</p>
              <p className="mt-3 text-sm">
                <a href={`tel:${agent.phone}`} className="hover:text-[var(--color-teal)]">
                  {agent.phone}
                </a>
              </p>
              <p className="text-sm">
                <a
                  href={`mailto:${agent.email}`}
                  className="hover:text-[var(--color-teal)]"
                >
                  {agent.email}
                </a>
              </p>
              <Link
                href={`/agents/${agent.slug}`}
                className="re-button re-button-ghost mt-4 w-full"
              >
                More from {agent.display_name.split(' ')[0]}
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
    </article>
  );
}
