'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

/**
 * The booking form.
 *
 * It posts to a route handler so the validation, the rate limit and the
 * capacity check all run on the server. Nothing is trusted from here — the
 * client cannot promise a table it has not actually booked.
 */

export type SlotOption = { id: string; starts_at: string; remaining: number };
export type DayOption = { date: string; label: string; slots: SlotOption[] };

type Alternatives = { id: string; starts_at: string; remaining: number }[];

type FormState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | {
      kind: 'error';
      message: string;
      fields?: Record<string, string>;
      alternatives?: Alternatives;
    };

const PARTY_SIZES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function formatTime(value: string): string {
  const [hours, minutes] = value.split(':');
  const hour = Number(hours);
  const suffix = hour >= 12 ? 'pm' : 'am';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minutes} ${suffix}`;
}

export function BookingForm({ days }: { days: DayOption[] }) {
  const router = useRouter();
  const [date, setDate] = useState(days[0]?.date ?? '');
  const [partySize, setPartySize] = useState('2');
  const [slotId, setSlotId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [allergyNotes, setAllergyNotes] = useState('');
  const [state, setState] = useState<FormState>({ kind: 'idle' });
  const [reference, setReference] = useState('');

  const day = useMemo(() => days.find((entry) => entry.date === date), [days, date]);
  const slots = useMemo(() => (day?.slots ?? []).filter((slot) => slot.remaining > 0), [day]);

  const selectedSlot = slots.find((slot) => slot.id === slotId) ?? slots[0];

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedSlot) {
      setState({
        kind: 'error',
        message: 'That evening is fully booked. Try another date.',
      });
      return;
    }

    setState({ kind: 'sending' });
    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          serviceDate: date,
          slotId: selectedSlot.id,
          partySize: Number(partySize),
          name,
          email,
          phone,
          notes,
          allergyNotes,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        reference?: string;
        message?: string;
        fieldErrors?: Record<string, string>;
        alternatives?: Alternatives;
      };

      if (response.ok && payload.ok && payload.reference) {
        router.push(`/reservations/confirmed?reference=${encodeURIComponent(payload.reference)}`);
        return;
      }

      setState({
        kind: 'error',
        message: payload.message ?? 'Something went wrong. Please try again.',
        fields: payload.fieldErrors,
        alternatives: payload.alternatives,
      });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  function onLookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = reference.trim();
    if (!trimmed) return;
    router.push(`/reservations/confirmed?reference=${encodeURIComponent(trimmed)}`);
  }

  return (
    <div className="grid gap-16 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <form onSubmit={onSubmit} noValidate className="grid gap-6">
          <div className="grid gap-6 md:grid-cols-3">
            <label className="block">
              <span className="rest-eyebrow">Date</span>
              <select
                name="serviceDate"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setSlotId('');
                }}
                className="rest-field mt-2"
              >
                {days.map((entry) => (
                  <option key={entry.date} value={entry.date}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="rest-eyebrow">Party</span>
              <select
                name="partySize"
                value={partySize}
                onChange={(event) => setPartySize(event.target.value)}
                className="rest-field mt-2"
              >
                {PARTY_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size} {size === 1 ? 'guest' : 'guests'}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="rest-eyebrow">Seating</span>
              <select
                name="slotId"
                value={selectedSlot?.id ?? ''}
                onChange={(event) => setSlotId(event.target.value)}
                className="rest-field mt-2"
                disabled={slots.length === 0}
              >
                {slots.length === 0 ? (
                  <option value="">Fully booked</option>
                ) : (
                  slots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {formatTime(slot.starts_at)} — {slot.remaining} left
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <label className="block">
              <span className="rest-eyebrow">Name</span>
              <input
                name="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={80}
                placeholder="Who is the table under?"
                className="rest-field mt-2"
                aria-describedby={
                  state.kind === 'error' && state.fields?.name ? 'booking-name-error' : undefined
                }
              />
              {state.kind === 'error' && state.fields?.name ? (
                <p id="booking-name-error" className="rest-error">
                  {state.fields.name}
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="rest-eyebrow">Email</span>
              <input
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                maxLength={160}
                placeholder="you@example.com"
                className="rest-field mt-2"
                aria-describedby={
                  state.kind === 'error' && state.fields?.email ? 'booking-email-error' : undefined
                }
              />
              {state.kind === 'error' && state.fields?.email ? (
                <p id="booking-email-error" className="rest-error">
                  {state.fields.email}
                </p>
              ) : null}
            </label>
          </div>

          <label className="block">
            <span className="rest-eyebrow">Phone</span>
            <input
              name="phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
              maxLength={40}
              placeholder="In case plans change"
              className="rest-field mt-2"
              aria-describedby={
                state.kind === 'error' && state.fields?.phone ? 'booking-phone-error' : undefined
              }
            />
            {state.kind === 'error' && state.fields?.phone ? (
              <p id="booking-phone-error" className="rest-error">
                {state.fields.phone}
              </p>
            ) : null}
          </label>

          <label className="block">
            <span className="rest-eyebrow">Anything we should know</span>
            <textarea
              name="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="An anniversary, a quiet corner, a wheelchair — anything at all."
              className="rest-field mt-2"
            />
          </label>

          <label className="block">
            <span className="rest-eyebrow">Allergies</span>
            <textarea
              name="allergyNotes"
              value={allergyNotes}
              onChange={(event) => setAllergyNotes(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="We read every note by hand before service."
              className="rest-field mt-2"
            />
          </label>

          {state.kind === 'error' ? (
            <div role="alert" className="border-l border-[var(--color-danger)] pl-4">
              <p className="text-[var(--color-danger)]">{state.message}</p>
              {state.alternatives && state.alternatives.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {state.alternatives.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => {
                        setSlotId(slot.id);
                        setState({ kind: 'idle' });
                      }}
                      className="rest-eyebrow border border-[var(--color-hairline-strong)] px-3 py-2 transition-colors duration-500 hover:border-[var(--color-candle)] hover:text-[var(--color-candle)]"
                    >
                      {formatTime(slot.starts_at)} — {slot.remaining} left
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div>
            <button type="submit" className="rest-button" disabled={state.kind === 'sending'}>
              {state.kind === 'sending' ? 'Holding your table…' : 'Request the table'}
            </button>
          </div>
        </form>
      </div>

      {/* Finding a booking again needs no account — the reference is enough. */}
      <aside className="lg:col-span-4 lg:col-start-9">
        <div className="rest-rule pt-6">
          <p className="rest-eyebrow">Already booked</p>
          <h2 className="rest-display-sm mt-4">Find your table</h2>
          <p className="mt-4 text-sm text-[var(--color-parchment-muted)]">
            Enter the reference we gave you — it looks like{' '}
            <span className="text-[var(--color-candle)]">EA-XXXXXXXX</span> — and we will pull the
            booking up.
          </p>

          <form onSubmit={onLookup} className="mt-6 flex flex-wrap gap-3">
            <label className="block flex-1">
              <span className="sr-only">Booking reference</span>
              <input
                name="reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="EA-XXXXXXXX"
                className="rest-field"
                maxLength={16}
              />
            </label>
            <button type="submit" className="rest-button rest-button-ghost">
              Look it up
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
