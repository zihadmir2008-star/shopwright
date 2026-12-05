import Link from 'next/link';

/**
 * The maker card.
 *
 * A maker's name, location and a one-line practice statement, in the maker's
 * own colour. It appears on every listing, every order line and every maker
 * page, because it is what tells a buyer that the other side of the transaction
 * is a person with a workshop, not a warehouse.
 */
export function MakerCard({
  shopName,
  makerSlug,
  practice,
  location,
  accent,
  size = 'default',
}: {
  shopName: string;
  makerSlug: string;
  practice?: string;
  location?: string;
  accent: string;
  size?: 'default' | 'large';
}) {
  return (
    <div className="mk-maker-card">
      <span className="mk-maker-dot" style={{ background: accent }} aria-hidden="true" />
      <span>
        <Link
          href={`/makers/${makerSlug}`}
          className="font-medium text-[var(--color-ink)] hover:underline"
          style={{ borderBottom: `2px solid ${accent}` }}
        >
          {shopName}
        </Link>
        {location ? (
          <span className="ml-2 text-[var(--color-ink-muted)]">{location}</span>
        ) : null}
        {practice && size === 'large' ? (
          <p className="mt-1 max-w-prose text-sm text-[var(--color-ink-body)]">{practice}</p>
        ) : null}
      </span>
    </div>
  );
}
