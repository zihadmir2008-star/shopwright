import type { Metadata } from 'next';
import Link from 'next/link';
import { lookupReservation } from '@/lib/reservations';

export const metadata: Metadata = {
  title: 'Your table',
  robots: { index: false, follow: false },
};

/**
 * The confirmation and lookup screen.
 *
 * A reference is the capability: the request publishes it, and the row policy
 * lets the public read exactly the booking that carries it. No account, no
 * session, and nobody else's booking is reachable.
 */
export default async function ConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string }>;
}) {
  const { reference } = await searchParams;
  const reservation = reference ? await lookupReservation(reference) : null;

  if (!reservation) {
    return (
      <section className="rest-container pt-24">
        <p className="rest-eyebrow">Your table</p>
        <h1 className="rest-display mt-6 max-w-2xl">We cannot find that booking.</h1>
        <p className="mt-6 max-w-lg text-[var(--color-parchment-soft)]">
          The reference looks like <span className="text-[var(--color-candle)]">EA-XXXXXXXX</span>.
          Check it and try again — or call the house on +1 555 0177 and we will find you.
        </p>
        <Link href="/reservations" className="rest-button mt-9">
          Back to reservations
        </Link>
      </section>
    );
  }

  return (
    <section className="rest-container pt-16 md:pt-24">
      <p className="rest-eyebrow rest-reveal">Your table</p>
      <h1 className="rest-display rest-reveal mt-6 max-w-3xl">
        We will be waiting, {reservation.name.split(' ')[0]}.
      </h1>

      <div className="rest-rule mt-12 grid gap-10 pt-10 md:grid-cols-3">
        <div>
          <p className="rest-eyebrow">Reference</p>
          <p className="mt-3 font-[family-name:var(--font-display)] text-3xl text-[var(--color-candle)]">
            {reservation.reference}
          </p>
        </div>
        <div>
          <p className="rest-eyebrow">Seating</p>
          <p className="mt-3 text-xl">
            {reservation.starts_at} · {reservation.service_date}
          </p>
          <p className="mt-1 text-[var(--color-parchment-muted)]">
            A table for {reservation.party_size}
          </p>
        </div>
        <div>
          <p className="rest-eyebrow">Status</p>
          <p className="mt-3 text-xl capitalize">{reservation.status.replace('_', ' ')}</p>
        </div>
      </div>

      {reservation.allergy_notes ? (
        <div className="rest-rule mt-10 pt-8">
          <p className="rest-eyebrow">Your note</p>
          <p className="mt-3 max-w-2xl text-[var(--color-parchment-soft)]">
            {reservation.allergy_notes}
          </p>
          <p className="mt-3 text-sm text-[var(--color-parchment-muted)]">
            Every allergy note is read by hand before service.
          </p>
        </div>
      ) : null}

      <div className="mt-12 flex flex-wrap gap-4">
        <Link href="/menu" className="rest-button rest-button-ghost">
          Read the menu
        </Link>
        <Link href="/reservations" className="rest-button rest-button-ghost">
          Book another table
        </Link>
      </div>
    </section>
  );
}
