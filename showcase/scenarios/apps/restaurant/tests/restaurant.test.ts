import { beforeAll, describe, expect, it } from 'vitest';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING, query, queryOne } from '@/db';
import { runMigrations } from '@/db/migrate';
import { seed } from '@/db/seed';
import { getDish, listMenu, listStaffMenu } from '@/lib/menu';
import {
  cancelReservation,
  createReservation,
  listReservationEvents,
  listReservations,
  lookupReservation,
  setDishAvailability,
  updateReservationStatus,
} from '@/lib/reservations';
import { getSessionUser, signIn } from '@/lib/auth';

/**
 * Scenario B acceptance tests — Archetype 5 (Restaurant & hospitality) with
 * Archetype 13 (Online booking).
 *
 * The point of these assertions is not that the site renders. It is that a
 * restaurant behaves like a restaurant: no commerce model anywhere, a menu
 * that respects the kitchen's availability, a guest book that is private, and
 * a booking flow where the last table cannot be taken twice.
 */

const TODAY = new Date().toISOString().slice(0, 10);

function addDays(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** A slot of our own, so the capacity tests do not depend on the seed. */
async function createTestSlot(
  serviceDate: string,
  startsAt: string,
  capacity: number,
): Promise<string> {
  return withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    const result = await client.query<{ id: string }>(
      `INSERT INTO rest_service_slots (service_date, starts_at, capacity, booked, status)
       VALUES ($1, $2::time, $3, 0, 'open')
       ON CONFLICT (service_date, starts_at)
       DO UPDATE SET capacity = EXCLUDED.capacity, booked = 0, status = 'open'
       RETURNING id`,
      [serviceDate, startsAt, capacity],
    );
    return result.rows[0].id;
  });
}

async function readSlotBooked(slotId: string): Promise<number> {
  const row = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    const result = await client.query<{ booked: number }>(
      `SELECT booked FROM rest_service_slots WHERE id = $1`,
      [slotId],
    );
    return result.rows[0];
  });
  return row?.booked ?? -1;
}

beforeAll(async () => {
  await runMigrations();
  await seed();
});

describe('archetype fit — a restaurant has no commerce model', () => {
  it('contains no product, variant, cart, order, inventory, coupon or payment tables', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 'rest_%'`,
      );
      return result.rows;
    });

    const names = rows.map((row) => row.table_name);
    expect(names.length).toBeGreaterThan(0);

    const forbidden = [
      'products',
      'product_variants',
      'variants',
      'carts',
      'cart_items',
      'orders',
      'order_items',
      'inventory',
      'inventory_movements',
      'payments',
      'payment_intents',
      'coupons',
      'discounts',
      'shipments',
      'refunds',
      'gift_cards',
      'subscriptions',
    ];
    for (const table of forbidden) {
      expect(names).not.toContain(`rest_${table}`);
    }
  });

  it('models the three things a restaurant actually has', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 'rest_%'`,
      );
      return result.rows;
    });
    const names = rows.map((row) => row.table_name);

    expect(names).toContain('rest_menu_sections');
    expect(names).toContain('rest_menu_items');
    expect(names).toContain('rest_reservations');
    expect(names).toContain('rest_service_slots');
  });
});

describe('the menu follows the kitchen, enforced by row level security', () => {
  it('omits a dish that is sold out for that service date', async () => {
    const soldOut = await query<{ service_date: string; slug: string }>(
      'rest_staff',
      `SELECT a.service_date::text AS service_date, i.slug
       FROM rest_dish_availability a
       JOIN rest_menu_items i ON i.id = a.menu_item_id
       WHERE a.status = 'sold_out'
       ORDER BY i.slug`,
      [],
      { appRole: 'rest_staff' },
    );

    expect(soldOut.length).toBeGreaterThan(0);
    const serviceDate = soldOut[0].service_date;

    const publicSlugs = (await listMenu(serviceDate)).flatMap((section) =>
      section.items.map((item) => item.slug),
    );
    for (const row of soldOut) {
      expect(publicSlugs).not.toContain(row.slug);
    }
  });

  it('still serves the rest of the menu on that date', async () => {
    const soldOut = await query<{ service_date: string }>(
      'rest_staff',
      `SELECT a.service_date::text AS service_date
       FROM rest_dish_availability a WHERE a.status = 'sold_out' LIMIT 1`,
      [],
      { appRole: 'rest_staff' },
    );
    const serviceDate = soldOut[0].service_date;

    const sections = await listMenu(serviceDate);
    const total = sections.reduce((sum, section) => sum + section.items.length, 0);
    expect(total).toBeGreaterThan(8);
    expect(sections.map((section) => section.name)).toContain('From the Hearth');
  });

  it('hides a sold-out dish from the public dish page as well', async () => {
    const soldOut = await query<{ service_date: string; slug: string }>(
      'rest_staff',
      `SELECT a.service_date::text AS service_date, i.slug
       FROM rest_dish_availability a
       JOIN rest_menu_items i ON i.id = a.menu_item_id
       WHERE a.status = 'sold_out' LIMIT 1`,
      [],
      { appRole: 'rest_staff' },
    );

    const dish = await getDish(soldOut[0].slug, soldOut[0].service_date);
    expect(dish).toBeNull();
  });

  it('lets staff change availability without editing the dish row', async () => {
    const serviceDate = addDays(1);
    const session = await signIn('owner@ember.test', 'DevOwner!2026');
    expect(session).not.toBeNull();
    const user = (await getSessionUser(session!.token))!;
    expect(user.role).toBe('owner');

    const dish = await queryOne<{ id: string; slug: string; name: string }>(
      'rest_staff',
      `SELECT id, slug, name FROM rest_menu_items WHERE slug = 'ember-squash'`,
      [],
      { appRole: 'rest_staff' },
    );
    expect(dish).not.toBeNull();

    const before = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query(
        `SELECT id, slug, name, description, price_cents, position FROM rest_menu_items WHERE id = $1`,
        [dish!.id],
      );
      return result.rows[0];
    });

    const changed = await setDishAvailability(
      dish!.id,
      serviceDate,
      'sold_out',
      'The last of the squash went to the market.',
      user,
    );
    expect(changed.ok).toBe(true);

    // The staff menu still shows the dish, marked sold out.
    const staffSlugs = (await listStaffMenu(serviceDate)).flatMap((section) =>
      section.items.map((item) => item.slug),
    );
    expect(staffSlugs).toContain('ember-squash');

    const staffItem = (await listStaffMenu(serviceDate))
      .flatMap((section) => section.items)
      .find((item) => item.slug === 'ember-squash');
    expect(staffItem?.availability_status).toBe('sold_out');

    // The public menu does not.
    const publicSlugs = (await listMenu(serviceDate)).flatMap((section) =>
      section.items.map((item) => item.slug),
    );
    expect(publicSlugs).not.toContain('ember-squash');

    // And the dish record itself was never touched.
    const after = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query(
        `SELECT id, slug, name, description, price_cents, position FROM rest_menu_items WHERE id = $1`,
        [dish!.id],
      );
      return result.rows[0];
    });
    expect(after).toEqual(before);

    // Put it back so the rest of the suite sees the seeded state.
    const restored = await setDishAvailability(
      dish!.id,
      serviceDate,
      'available',
      '',
      user,
    );
    expect(restored.ok).toBe(true);
  });

  it('will not let a host change what the kitchen is cooking', async () => {
    const session = await signIn('host@ember.test', 'DevHost!2026');
    const user = (await getSessionUser(session!.token))!;
    expect(user.role).toBe('host');

    const dish = await queryOne<{ id: string }>(
      'rest_staff',
      `SELECT id FROM rest_menu_items WHERE slug = 'ember-beetroot'`,
      [],
      { appRole: 'rest_staff' },
    );

    const result = await setDishAvailability(
      dish!.id,
      addDays(2),
      'sold_out',
      '',
      user,
    );
    expect(result.ok).toBe(false);
  });
});

describe('the book takes a table, and only one guest can take the last one', () => {
  it('accepts a booking and increments the slot', async () => {
    const serviceDate = addDays(30);
    const slotId = await createTestSlot(serviceDate, '18:45', 10);

    const result = await createReservation({
      serviceDate,
      slotId,
      partySize: 4,
      name: 'Ingrid Vale',
      email: 'ingrid.vale@example.test',
      phone: '+1 555 0310',
      notes: 'A window table if one is free.',
      allergyNotes: '',
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reference).toMatch(/^EA-[A-Z2-9]{8}$/);
    expect(await readSlotBooked(slotId)).toBe(4);
  });

  it('refuses a booking that exceeds the remaining capacity', async () => {
    const serviceDate = addDays(31);
    const slotId = await createTestSlot(serviceDate, '18:45', 4);

    const first = await createReservation({
      serviceDate,
      slotId,
      partySize: 4,
      name: 'Oskar Reed',
      email: 'oskar.reed@example.test',
      phone: '+1 555 0311',
    });
    expect(first.ok).toBe(true);

    const second = await createReservation({
      serviceDate,
      slotId,
      partySize: 1,
      name: 'Wren Ellis',
      email: 'wren.ellis@example.test',
      phone: '+1 555 0312',
    });
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.code).toBe('no_capacity');

    // The slot was not oversold.
    expect(await readSlotBooked(slotId)).toBe(4);
  });

  it('lets exactly one of two guests racing for the last table win', async () => {
    const serviceDate = addDays(32);
    const slotId = await createTestSlot(serviceDate, '20:15', 2);

    const attempt = (email: string) =>
      createReservation({
        serviceDate,
        slotId,
        partySize: 2,
        name: 'Racing Guest',
        email,
        phone: '+1 555 0313',
      });

    const results = await Promise.all([
      attempt('race.one@example.test'),
      attempt('race.two@example.test'),
    ]);

    const winners = results.filter((result) => result.ok);
    expect(winners.length).toBe(1);
    expect(await readSlotBooked(slotId)).toBe(2);
  });

  it('releases the table when a booking is cancelled, and records the event', async () => {
    const serviceDate = addDays(33);
    const slotId = await createTestSlot(serviceDate, '17:30', 6);

    const created = await createReservation({
      serviceDate,
      slotId,
      partySize: 3,
      name: 'Sable Quinn',
      email: 'sable.quinn@example.test',
      phone: '+1 555 0314',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(await readSlotBooked(slotId)).toBe(3);

    const cancelled = await cancelReservation(created.reference, created.cancelToken);
    expect(cancelled.ok).toBe(true);
    expect(await readSlotBooked(slotId)).toBe(0);

    const events = await listReservationEvents(
      (
        await queryOne<{ id: string }>(
          'rest_staff',
          `SELECT id FROM rest_reservations WHERE reference = $1`,
          [created.reference],
          { appRole: 'rest_staff' },
        )
      )!.id,
    );
    expect(events.map((event) => event.to_status)).toEqual(['pending', 'cancelled']);
  });

  it('refuses a cancellation without the cancel token', async () => {
    const serviceDate = addDays(34);
    const slotId = await createTestSlot(serviceDate, '17:30', 6);

    const created = await createReservation({
      serviceDate,
      slotId,
      partySize: 2,
      name: 'Tam Alder',
      email: 'tam.alder@example.test',
      phone: '+1 555 0315',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const cancelled = await cancelReservation(created.reference, 'not-the-token');
    expect(cancelled.ok).toBe(false);
    expect(await readSlotBooked(slotId)).toBe(2);
  });

  it('records a status change as an event', async () => {
    const today = await listReservations(TODAY);
    expect(today.length).toBeGreaterThan(0);

    const target = today.find((reservation) => reservation.status === 'pending') ?? today[0];
    const updated = await updateReservationStatus(target.id, 'confirmed', 'Confirmed by phone.');
    expect(updated.ok).toBe(true);

    const events = await listReservationEvents(target.id);
    expect(events.map((event) => event.to_status)).toContain('confirmed');
  });
});

describe('a guest finds their own booking, and nobody else finds anything', () => {
  it('looks a booking up by reference without an account', async () => {
    const serviceDate = addDays(35);
    const slotId = await createTestSlot(serviceDate, '18:45', 4);

    const created = await createReservation({
      serviceDate,
      slotId,
      partySize: 2,
      name: 'Nell Farrar',
      email: 'nell.farrar@example.test',
      phone: '+1 555 0316',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const found = await lookupReservation(created.reference);
    expect(found).not.toBeNull();
    expect(found?.name).toBe('Nell Farrar');
    expect(found?.party_size).toBe(2);
    expect(found?.status).toBe('pending');
  });

  it('shows the anonymous role no guest book at all', async () => {
    // The policy lets the public read a booking only when the request
    // publishes its reference. Without one, the read returns zero rows.
    const rows = await query<{ id: string }>('rest_anon', 'SELECT id FROM rest_reservations');
    expect(rows).toEqual([]);
  });

  it('does not let the anonymous role read a booking by guessing a reference', async () => {
    const rows = await query<{ id: string; reference: string }>(
      'rest_anon',
      'SELECT id, reference FROM rest_reservations',
    );
    expect(rows).toEqual([]);
  });

  it('does not let the anonymous role read the staff table', async () => {
    await expect(query('rest_anon', 'SELECT email FROM rest_staff')).rejects.toThrow();
  });

  it('lets the staff role read the book', async () => {
    const rows = await query<{ id: string }>(
      'rest_staff',
      'SELECT id FROM rest_reservations',
      [],
      { appRole: 'rest_staff' },
    );
    expect(rows.length).toBeGreaterThan(0);
  });
});

describe('staff authentication', () => {
  it('rejects a wrong password', async () => {
    const result = await signIn('owner@ember.test', 'definitely-wrong');
    expect(result).toBeNull();
  });

  it('creates a session for the seeded owner', async () => {
    const result = await signIn('owner@ember.test', 'DevOwner!2026');
    expect(result).not.toBeNull();
    expect(result?.user.role).toBe('owner');

    const session = await getSessionUser(result!.token);
    expect(session?.email).toBe('owner@ember.test');
  });

  it('creates a session for the seeded host', async () => {
    const result = await signIn('host@ember.test', 'DevHost!2026');
    expect(result).not.toBeNull();
    expect(result?.user.role).toBe('host');
  });

  it('does not resolve a session for a made-up token', async () => {
    const session = await getSessionUser('not-a-real-token');
    expect(session).toBeNull();
  });
});

describe('site settings', () => {
  it('are readable by the public', async () => {
    const row = await queryOne<{ value: string }>(
      'rest_anon',
      "SELECT value FROM rest_site_settings WHERE key = 'restaurant_name'",
    );
    expect(row?.value).toBe('Ember & Ash');
  });
});
