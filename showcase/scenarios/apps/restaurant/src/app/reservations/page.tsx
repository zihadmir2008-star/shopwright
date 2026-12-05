import type { Metadata } from 'next';
import { BookingForm, type DayOption } from '@/components/BookingForm';
import { listSlots } from '@/lib/menu';

export const metadata: Metadata = {
  title: 'Reservations',
  description: 'Request a table. No account is needed — the reference we give you is enough.',
};

function label(date: string): string {
  const value = new Date(`${date}T12:00:00Z`);
  return value.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

export default async function ReservationsPage() {
  const days: DayOption[] = [];
  const today = new Date();

  for (let offset = 0; offset < 21; offset += 1) {
    const date = new Date(today.getTime() + offset * 86_400_000);
    if (date.getUTCDay() === 1) continue; // closed on Mondays
    const iso = date.toISOString().slice(0, 10);
    const slots = await listSlots(iso);
    if (slots.length === 0) continue;
    days.push({
      date: iso,
      label: label(iso),
      slots: slots.map((slot) => ({
        id: slot.id,
        starts_at: slot.starts_at,
        remaining: slot.capacity - slot.booked,
      })),
    });
    if (days.length === 14) break;
  }

  return (
    <section className="rest-container pt-16 md:pt-24">
      <p className="rest-eyebrow rest-reveal">Reservations</p>
      <h1 className="rest-display rest-reveal mt-6 max-w-3xl">Take a table.</h1>
      <p className="rest-reveal mt-7 max-w-xl text-[var(--color-parchment-soft)]">
        Three seatings each evening. A request is confirmed immediately while a table remains; the
        reference we give you is how you find it again.
      </p>

      <div className="mt-14">
        <BookingForm days={days} />
      </div>

      <div className="rest-rule mt-24 grid gap-10 pt-10 md:grid-cols-3">
        <div>
          <p className="rest-eyebrow">Large tables</p>
          <p className="mt-3 text-sm text-[var(--color-parchment-muted)]">
            We seat parties of up to twelve at the table. Anything larger is the private room —
            write to the house.
          </p>
        </div>
        <div>
          <p className="rest-eyebrow">Cancelling</p>
          <p className="mt-3 text-sm text-[var(--color-parchment-muted)]">
            Find your booking with the reference and cancel it there. The table goes back into the
            book immediately.
          </p>
        </div>
        <div>
          <p className="rest-eyebrow">Deposits</p>
          <p className="mt-3 text-sm text-[var(--color-parchment-muted)]">
            No deposit is taken. No payment is taken at all in this demonstration build.
          </p>
        </div>
      </div>
    </section>
  );
}
