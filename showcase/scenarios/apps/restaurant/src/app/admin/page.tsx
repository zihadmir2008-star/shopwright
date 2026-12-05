import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { SESSION_COOKIE } from '@sc/app-core/session';
import { AvailabilityBoard } from '@/components/AvailabilityBoard';
import { StaffSignIn } from '@/components/StaffSignIn';
import { getSessionUser } from '@/lib/auth';
import { listStaffMenu, listStaffSlots } from '@/lib/menu';
import { listReservations } from '@/lib/reservations';
import { nextServiceDate } from '../page';

export const metadata: Metadata = {
  title: 'Service console',
  robots: { index: false, follow: false },
};

/**
 * The staff console.
 *
 * A separate surface from the public site, guarded by the session cookie. The
 * guest book is personal data, so it is never reachable by the public role —
 * and a hidden menu is not what protects it.
 */
export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = token ? await getSessionUser(token) : null;

  if (!user) {
    return (
      <section className="rest-container pt-20">
        <div className="max-w-sm">
          <p className="rest-eyebrow rest-reveal">Service console</p>
          <h1 className="rest-display rest-reveal mt-5">Staff sign in</h1>
          <p className="rest-reveal mt-5 text-sm text-[var(--color-parchment-muted)]">
            A seeded owner is available for the acceptance run: owner@ember.test / DevOwner!2026
          </p>
          <div className="rest-console mt-8 p-6">
            <StaffSignIn />
          </div>
        </div>
      </section>
    );
  }

  const serviceDate = nextServiceDate();
  const [sections, slots, reservations] = await Promise.all([
    listStaffMenu(serviceDate),
    listStaffSlots(serviceDate),
    listReservations(serviceDate),
  ]);

  const dishes = sections.flatMap((section) =>
    section.items.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      status: item.availability_status,
    })),
  );

  const covers = reservations
    .filter((reservation) => reservation.status !== 'cancelled')
    .reduce((sum, reservation) => sum + reservation.party_size, 0);

  return (
    <section className="rest-container pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="rest-eyebrow rest-reveal">Service console</p>
          <h1 className="rest-display rest-reveal mt-4">Tonight · {serviceDate}</h1>
        </div>
        <p className="rest-eyebrow">
          {user.display_name} · {user.role}
        </p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-4">
        {[
          { label: 'Covers', value: covers },
          { label: 'Bookings', value: reservations.length },
          { label: 'Seatings', value: slots.length },
          { label: 'Dishes', value: dishes.length },
        ].map((stat) => (
          <div key={stat.label} className="rest-console p-5">
            <p className="rest-eyebrow">{stat.label}</p>
            <p className="mt-3 font-[family-name:var(--font-display)] text-4xl text-[var(--color-parchment)]">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 className="rest-display-sm">The book</h2>
          <div className="rest-console mt-6">
            <div className="rest-console-head">
              <span className="rest-eyebrow">{serviceDate}</span>
              <span className="rest-eyebrow">{reservations.length} bookings</span>
            </div>
            {reservations.length === 0 ? (
              <p className="px-4 py-6 text-sm text-[var(--color-parchment-muted)]">
                Nothing booked for this service yet.
              </p>
            ) : (
              reservations.map((reservation) => (
                <div key={reservation.id} className="rest-console-row">
                  <span className="rest-eyebrow">{reservation.starts_at}</span>
                  <span>
                    <span className="text-[var(--color-parchment)]">{reservation.name}</span>
                    <span className="ml-2 text-[var(--color-parchment-muted)]">
                      party of {reservation.party_size}
                    </span>
                    <span className="mono ml-2 text-xs text-[var(--color-parchment-muted)]">
                      {reservation.reference}
                    </span>
                  </span>
                  <span className="rest-eyebrow capitalize">{reservation.status}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <h2 className="rest-display-sm">The kitchen board</h2>
          <p className="mt-3 text-sm text-[var(--color-parchment-muted)]">
            Marking a dish sold out writes to the availability table for this date. The dish itself
            is never edited.
          </p>
          <div className="rest-console mt-6">
            <div className="rest-console-head">
              <span className="rest-eyebrow">Availability</span>
              <span className="rest-eyebrow">{serviceDate}</span>
            </div>
            <AvailabilityBoard items={dishes} serviceDate={serviceDate} />
          </div>
        </div>
      </div>
    </section>
  );
}
