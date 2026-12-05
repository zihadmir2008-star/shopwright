import { randomBytes } from 'node:crypto';
import { rateLimit } from '@sc/app-core/rate-limit';
import { publicReference } from '@sc/app-core/session';
import { z } from 'zod';
import { query, withDb } from '@/db';
import type { AvailabilityStatus } from '@/lib/menu';

/**
 * The reservation book.
 *
 * This is the archetype's hard part: capacity is time-bound, two guests may
 * race for the last table, and the guest book is personal data. Three rules
 * follow from that and each is enforced somewhere different:
 *
 *   1. Capacity is re-checked inside the booking transaction, and the slot
 *      counter is moved by one atomic UPDATE (see app.claim_slot). Two
 *      guests racing for the last table cannot both win.
 *   2. The guest book is protected by row level security. The public role
 *      can only see the single booking whose reference (or cancel token) the
 *      request published as `app.session_key`.
 *   3. Every status transition writes a row to rest_reservation_events, so
 *      the history of a booking survives after the booking itself moves on.
 */

export const reservationSchema = z.object({
  serviceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date in the YYYY-MM-DD format.'),
  slotId: z.string().uuid('Choose a time slot.'),
  partySize: z.coerce
    .number()
    .int()
    .min(1, 'A table needs at least one guest.')
    .max(12, 'We seat parties of up to twelve.'),
  name: z.string().trim().min(2, 'Tell us who the table is under.').max(80),
  email: z.string().trim().email('Enter a valid email address.').max(160),
  phone: z.string().trim().min(5, 'A phone number lets us reach you.').max(40),
  notes: z.string().trim().max(1000).optional().default(''),
  allergyNotes: z.string().trim().max(1000).optional().default(''),
});

export type ReservationInput = z.infer<typeof reservationSchema>;

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export const RESERVATION_STATUSES: ReservationStatus[] = [
  'pending',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
];

export type ReservationView = {
  id: string;
  reference: string;
  service_date: string;
  starts_at: string;
  party_size: number;
  name: string;
  email: string;
  phone: string;
  notes: string;
  allergy_notes: string;
  status: ReservationStatus;
  created_at: string;
};

export type ReservationEvent = {
  id: string;
  reservation_id: string;
  from_status: string | null;
  to_status: string;
  note: string;
  created_at: string;
};

export type AlternativeSlot = {
  id: string;
  starts_at: string;
  remaining: number;
};

export type CreateReservationFailure = {
  ok: false;
  error: string;
  code: 'invalid' | 'no_capacity' | 'rate_limited';
  fieldErrors?: Record<string, string>;
  alternatives?: AlternativeSlot[];
};

export type CreateReservationResult =
  | {
      ok: true;
      reference: string;
      cancelToken: string;
      serviceDate: string;
      startsAt: string;
      partySize: number;
    }
  | CreateReservationFailure;

export type CancelResult =
  | { ok: true; reference: string; status: ReservationStatus }
  | {
      ok: false;
      error: string;
      code: 'not_found' | 'already_cancelled' | 'not_cancellable';
    };

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const RESERVATION_SQL = `
  SELECT r.id, r.reference, r.service_date::text AS service_date,
         to_char(s.starts_at, 'HH24:MI') AS starts_at,
         r.party_size, r.name, r.email, r.phone, r.notes, r.allergy_notes,
         r.status, r.created_at
  FROM rest_reservations r
  JOIN rest_service_slots s ON s.id = r.slot_id`;

/**
 * The seatings still open on a date for a party of a given size.
 */
async function listAlternatives(
  serviceDate: string,
  partySize: number,
): Promise<AlternativeSlot[]> {
  return query<AlternativeSlot>(
    'rest_anon',
    `SELECT id, to_char(starts_at, 'HH24:MI') AS starts_at, capacity - booked AS remaining
     FROM rest_service_slots
     WHERE service_date = $1::date AND status = 'open' AND capacity - booked >= $2
     ORDER BY starts_at ASC`,
    [serviceDate, partySize],
  );
}

/**
 * Take a table.
 *
 * The whole double-booking story is one statement inside app.claim_slot: the
 * UPDATE takes a row lock on the slot, so a second guest who wants the same
 * seating waits here, and then re-evaluates `booked + party_size <= capacity`
 * against the number the first guest just wrote. Exactly one of them wins.
 */
export async function createReservation(input: unknown): Promise<CreateReservationResult> {
  const parsed = reservationSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      error: 'Please check the highlighted fields.',
      code: 'invalid',
      fieldErrors,
    };
  }

  const data = parsed.data;

  // Rate limited per address so one guest cannot hold every table in the
  // house by scripting the form.
  const limit = rateLimit(
    `rest:booking:${data.email.toLowerCase()}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_MS,
  );
  if (!limit.ok) {
    return {
      ok: false,
      error: `Too many booking attempts from this address. Try again in ${limit.retryAfterSeconds} seconds.`,
      code: 'rate_limited',
    };
  }

  const reference = publicReference('EA');
  const cancelToken = randomBytes(16).toString('hex');

  const outcome = await withDb('rest_anon', async (client) => {
    // The reference is published for this request, so the row this request
    // writes is the only row the public role may then read back.
    await client.query(`SELECT set_config('app.session_key', $1, true)`, [reference]);

    const claimed = await client.query<{ out_starts_at: string }>(
      `SELECT out_starts_at FROM app.claim_slot($1, $2, $3::date)`,
      [data.slotId, data.partySize, data.serviceDate],
    );
    if (claimed.rowCount === 0) {
      return { ok: false as const, code: 'no_capacity' as const };
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO rest_reservations
         (reference, cancel_token, service_date, slot_id, party_size, name, email, phone,
          notes, allergy_notes, status)
       VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,'pending')
       RETURNING id`,
      [
        reference,
        cancelToken,
        data.serviceDate,
        data.slotId,
        data.partySize,
        data.name,
        data.email,
        data.phone,
        data.notes,
        data.allergyNotes,
      ],
    );

    await client.query(
      `INSERT INTO rest_reservation_events (reservation_id, from_status, to_status, note)
       VALUES ($1, NULL, 'pending', 'Booking requested')`,
      [inserted.rows[0].id],
    );

    return { ok: true as const, startsAt: claimed.rows[0].out_starts_at };
  });

  if (!outcome.ok) {
    const alternatives = await listAlternatives(data.serviceDate, data.partySize);
    return {
      ok: false,
      code: outcome.code,
      error:
        'That seating filled while you were deciding. Here is what is still open that evening.',
      alternatives,
    };
  }

  return {
    ok: true,
    reference,
    cancelToken,
    serviceDate: data.serviceDate,
    startsAt: outcome.startsAt,
    partySize: data.partySize,
  };
}

/**
 * Give a table back.
 *
 * The cancel token is the authority; the reference alone only lets a guest
 * read their booking. Capacity is released inside the same transaction that
 * writes the cancellation, and the status change is recorded as an event.
 */
export async function cancelReservation(
  reference: string,
  token: string,
): Promise<CancelResult> {
  if (!reference || !token) {
    return {
      ok: false,
      error: 'We could not find that booking.',
      code: 'not_found',
    };
  }

  const outcome = await withDb('rest_anon', async (client) => {
    // The cancel token is published, so exactly this booking is readable.
    await client.query(`SELECT set_config('app.session_key', $1, true)`, [token]);

    const found = await client.query<{
      id: string;
      status: ReservationStatus;
      slot_id: string;
      party_size: number;
    }>(
      `SELECT id, status, slot_id, party_size
       FROM rest_reservations
       WHERE reference = $1 AND cancel_token = $2`,
      [reference, token],
    );
    if (found.rowCount === 0) {
      return { ok: false as const, code: 'not_found' as const };
    }

    const reservation = found.rows[0];
    if (reservation.status === 'cancelled') {
      return { ok: false as const, code: 'already_cancelled' as const };
    }
    if (reservation.status !== 'pending' && reservation.status !== 'confirmed') {
      return { ok: false as const, code: 'not_cancellable' as const };
    }

    const released = await client.query<{ booked: number }>(
      `SELECT app.release_slot($1, $2) AS booked`,
      [reservation.slot_id, reservation.party_size],
    );
    if (released.rows[0].booked < 0) {
      return { ok: false as const, code: 'not_cancellable' as const };
    }

    await client.query(`UPDATE rest_reservations SET status = 'cancelled' WHERE id = $1`, [
      reservation.id,
    ]);

    await client.query(
      `INSERT INTO rest_reservation_events (reservation_id, from_status, to_status, note)
       VALUES ($1, $2, 'cancelled', 'Cancelled by the guest')`,
      [reservation.id, reservation.status],
    );

    return { ok: true as const };
  });

  if (!outcome.ok) {
    const messages = {
      not_found: 'We could not find that booking.',
      already_cancelled: 'That booking has already been cancelled.',
      not_cancellable: 'That booking can no longer be cancelled — please call the restaurant.',
    } as const;
    return { ok: false, error: messages[outcome.code], code: outcome.code };
  }

  return { ok: true, reference, status: 'cancelled' };
}

/**
 * Find a booking with the reference alone. No account, no sign-in.
 *
 * The reference is the capability: the request publishes it as
 * `app.session_key`, and the row policy lets the public see exactly the row
 * whose reference matches. A read without a reference returns nothing.
 */
export async function lookupReservation(reference: string): Promise<ReservationView | null> {
  if (!reference) return null;
  return withDb('rest_anon', async (client) => {
    await client.query(`SELECT set_config('app.session_key', $1, true)`, [reference]);
    const result = await client.query<ReservationView>(
      `${RESERVATION_SQL} WHERE r.reference = $1`,
      [reference],
    );
    return result.rows[0] ?? null;
  });
}

/* -- staff surface ---------------------------------------------------------- */

/**
 * The book for one date. Staff only — the public role cannot read this table
 * at all, which the acceptance test asserts.
 */
export async function listReservations(serviceDate: string): Promise<ReservationView[]> {
  return query<ReservationView>(
    'rest_staff',
    `${RESERVATION_SQL} WHERE r.service_date = $1::date
     ORDER BY s.starts_at ASC, r.name ASC`,
    [serviceDate],
    { appRole: 'rest_staff' },
  );
}

export async function listReservationEvents(
  reservationId: string,
): Promise<ReservationEvent[]> {
  return query<ReservationEvent>(
    'rest_staff',
    `SELECT id, reservation_id, from_status, to_status, note, created_at
     FROM rest_reservation_events
     WHERE reservation_id = $1
     ORDER BY created_at ASC`,
    [reservationId],
    { appRole: 'rest_staff' },
  );
}

/**
 * Move a booking to a new status. Every transition writes an event row, so
 * the history is never a reconstruction.
 */
export async function updateReservationStatus(
  reservationId: string,
  toStatus: ReservationStatus,
  note: string,
): Promise<{ ok: true; status: ReservationStatus } | { ok: false; error: string }> {
  return withDb(
    'rest_staff',
    async (client) => {
      const found = await client.query<{ id: string; status: ReservationStatus }>(
        `SELECT id, status FROM rest_reservations WHERE id = $1`,
        [reservationId],
      );
      if (found.rowCount === 0) {
        return { ok: false as const, error: 'No such booking.' };
      }

      const current = found.rows[0].status;
      if (current === toStatus) return { ok: true as const, status: toStatus };

      await client.query(`UPDATE rest_reservations SET status = $2 WHERE id = $1`, [
        reservationId,
        toStatus,
      ]);

      await client.query(
        `INSERT INTO rest_reservation_events (reservation_id, from_status, to_status, note)
         VALUES ($1, $2, $3, $4)`,
        [reservationId, current, toStatus, note || `Moved to ${toStatus.replace('_', ' ')}`],
      );

      return { ok: true as const, status: toStatus };
    },
    { appRole: 'rest_staff' },
  );
}

/**
 * Mark a dish sold out (or back on) for one service date.
 *
 * This never touches rest_menu_items. Availability is its own table precisely
 * so the kitchen can change what is on tonight without editing the menu.
 */
export async function setDishAvailability(
  menuItemId: string,
  serviceDate: string,
  status: AvailabilityStatus,
  note: string,
  actor: { role: 'owner' | 'manager' | 'host' },
): Promise<{ ok: true } | { ok: false; error: string }> {
  // The archetype's permission matrix: the host owns the reservation book, the
  // kitchen owns the menu. A host may not change what the kitchen is cooking.
  if (actor.role === 'host') {
    return {
      ok: false,
      error: 'Hosts manage the reservation book. Ask the kitchen to change availability.',
    };
  }

  const rows = await query<{ id: string }>(
    'rest_staff',
    `INSERT INTO rest_dish_availability (menu_item_id, service_date, status, note)
     VALUES ($1, $2::date, $3, $4)
     ON CONFLICT (menu_item_id, service_date)
     DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note
     RETURNING id`,
    [menuItemId, serviceDate, status, note],
    { appRole: 'rest_staff' },
  );

  if (rows.length === 0) {
    return { ok: false, error: 'Could not change availability for that dish.' };
  }
  return { ok: true };
}
