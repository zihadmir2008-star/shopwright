import { randomBytes } from 'node:crypto';
import { hashPassword, publicReference } from '@sc/app-core/session';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

/**
 * Synthetic seed data for the restaurant scenario.
 *
 * Nothing here is real. Ember & Ash, its chef, its address, its dishes and its
 * guests are invented for the acceptance run, and the site says so in the
 * footer. The seeded accounts exist only so the acceptance test can sign in:
 *
 *   owner@ember.test   / DevOwner!2026     (owner)
 *   manager@ember.test / DevManager!2026   (manager)
 *   host@ember.test    / DevHost!2026      (host)
 */

const SECTIONS = [
  {
    name: 'First Movements',
    description: 'Small plates to begin, while the coals settle.',
    position: 0,
  },
  {
    name: 'From the Hearth',
    description: 'Cooked over ember and oak, and served in the order they are plated.',
    position: 1,
  },
  {
    name: 'The Garden Table',
    description: 'Vegetables given the same treatment as the meat, and taken as seriously.',
    position: 2,
  },
  {
    name: 'Sweet & Fortified',
    description: 'A short ending, and something to drink alongside it.',
    position: 3,
  },
];

type SeedItem = {
  slug: string;
  name: string;
  description: string;
  price_cents: number | null;
  allergens: string[];
  dietary_tags: string[];
  seed: string;
};

const ITEMS: Record<string, SeedItem[]> = {
  'First Movements': [
    {
      slug: 'ember-tasting',
      name: 'Nine-Course Tasting',
      description:
        'The full arc of the kitchen, nine courses chosen around what the market did that morning. Priced as one menu at the table, so it carries no individual price here.',
      price_cents: null,
      allergens: ['gluten', 'dairy', 'eggs', 'shellfish', 'fish', 'nuts', 'sesame'],
      dietary_tags: ['vegetarian_option', 'gluten_free_option'],
      seed: 'ember-tasting',
    },
    {
      slug: 'ember-oysters',
      name: 'Ember Oysters',
      description:
        'Half a dozen opened to order, with a warm apple mignonette and a spoon of cultured cream.',
      price_cents: 2400,
      allergens: ['shellfish', 'dairy'],
      dietary_tags: ['pescatarian'],
      seed: 'ember-oysters',
    },
    {
      slug: 'ember-tartare',
      name: 'Smoked Beef Tartare',
      description:
        'Hand-cut beef cured for forty hours, with smoked bone marrow and crisp shallot.',
      price_cents: 2600,
      allergens: ['mustard', 'sulphites'],
      dietary_tags: ['gluten_free'],
      seed: 'ember-tartare',
    },
    {
      slug: 'ember-chicory',
      name: 'Charred Chicory, Burnt Honey',
      description:
        'Cardoons and chicory blackened over the coals, with burnt honey and a soft sheep cheese.',
      price_cents: 1900,
      allergens: ['dairy', 'nuts'],
      dietary_tags: ['vegetarian'],
      seed: 'ember-chicory',
    },
  ],
  'From the Hearth': [
    {
      slug: 'ember-hare',
      name: 'Coal-Roasted Hare, Quince',
      description:
        'Hare cooked on the bone in the embers for five hours, with quince and juniper.',
      price_cents: 4600,
      allergens: ['celery', 'sulphites'],
      dietary_tags: ['gluten_free'],
      seed: 'ember-hare',
    },
    {
      slug: 'ember-turbot',
      name: 'Turbot on the Bone, Brown Butter',
      description:
        'A whole turbot cooked over oak, with brown butter, lemon thyme and sea salt.',
      price_cents: 5200,
      allergens: ['fish', 'dairy'],
      dietary_tags: ['gluten_free'],
      seed: 'ember-turbot',
    },
    {
      slug: 'ember-lamb',
      name: 'Smoked Lamb Shoulder, Rosemary',
      description:
        'Shoulder smoked for a day over rosemary and juniper, served with the pan juices.',
      price_cents: 4900,
      allergens: ['celery', 'gluten'],
      dietary_tags: [],
      seed: 'ember-lamb',
    },
    {
      slug: 'ember-duck',
      name: 'Ember Duck, Sour Cherry',
      description:
        'Breast cured in salt for two days, seared on the ember, with sour cherry and bitter leaves.',
      price_cents: 5400,
      allergens: ['celery', 'sulphites'],
      dietary_tags: ['gluten_free'],
      seed: 'ember-duck',
    },
  ],
  'The Garden Table': [
    {
      slug: 'ember-squash',
      name: 'Ember Squash, Sage, Aged Whey',
      description: 'Ember-roasted squash, whey caramel, sage and a little brown butter.',
      price_cents: 2800,
      allergens: ['dairy'],
      dietary_tags: ['vegetarian'],
      seed: 'ember-squash',
    },
    {
      slug: 'ember-beetroot',
      name: 'Salt-Baked Beetroot, Sorrel',
      description: 'Beetroot baked in a salt crust, with sorrel and a cold herb oil.',
      price_cents: 2400,
      allergens: [],
      dietary_tags: ['vegan', 'gluten_free'],
      seed: 'ember-beetroot',
    },
    {
      slug: 'ember-potato',
      name: 'Duchess Potato, Smoked Butter',
      description: 'Twice-cooked potato, smoked butter and a little horseradish.',
      price_cents: 1600,
      allergens: ['dairy'],
      dietary_tags: ['vegetarian', 'gluten_free'],
      seed: 'ember-potato',
    },
  ],
  'Sweet & Fortified': [
    {
      slug: 'ember-honey-tart',
      name: 'Burnt Honey Tart',
      description: 'A dark honey tart with a caramelised edge and crème fraîche.',
      price_cents: 1800,
      allergens: ['gluten', 'dairy', 'eggs'],
      dietary_tags: ['vegetarian'],
      seed: 'ember-honey-tart',
    },
    {
      slug: 'ember-cheese',
      name: 'Resonant Cheese, Oat Cracker',
      description: 'Three aged cheeses from within two hundred miles, with an oat cracker.',
      price_cents: 2100,
      allergens: ['dairy', 'gluten'],
      dietary_tags: ['vegetarian'],
      seed: 'ember-cheese',
    },
    {
      slug: 'ember-pairing',
      name: 'Cask-Aged Pairing, Five Glasses',
      description: 'Five glasses chosen against the menu, each from a small producer.',
      price_cents: 9500,
      allergens: ['sulphites'],
      dietary_tags: ['vegan', 'gluten_free'],
      seed: 'ember-pairing',
    },
  ],
};

/** Dinner service. Three seatings a night, each with its own table count. */
const SLOT_TEMPLATE = [
  { starts_at: '17:30', capacity: 18 },
  { starts_at: '18:45', capacity: 24 },
  { starts_at: '20:15', capacity: 20 },
];

const SERVICE_DAYS = 14;

type SeedReservation = {
  day: number;
  slot: string;
  party: number;
  name: string;
  email: string;
  phone: string;
  notes: string;
  allergy: string;
  /** Statuses after the initial `pending`, oldest first. */
  history: string[];
  note: string;
};

const RESERVATIONS: SeedReservation[] = [
  {
    day: 1,
    slot: '18:45',
    party: 2,
    name: 'Willa Hart',
    email: 'willa.hart@example.test',
    phone: '+1 555 0211',
    notes: 'An anniversary, if a quiet corner is free.',
    allergy: '',
    history: [],
    note: 'Booking requested',
  },
  {
    day: 1,
    slot: '20:15',
    party: 4,
    name: 'Rafael Soto',
    email: 'rafael.soto@example.test',
    phone: '+1 555 0212',
    notes: 'A business dinner.',
    allergy: 'No shellfish, please.',
    history: ['confirmed'],
    note: 'Booking requested',
  },
  {
    day: 0,
    slot: '17:30',
    party: 3,
    name: 'Nadia Okafor',
    email: 'nadia.okafor@example.test',
    phone: '+1 555 0213',
    notes: '',
    allergy: '',
    history: ['confirmed', 'seated'],
    note: 'Booking requested',
  },
  {
    day: 0,
    slot: '17:30',
    party: 2,
    name: 'Jonas Bexley',
    email: 'jonas.bexley@example.test',
    phone: '+1 555 0214',
    notes: 'Celebrating a birthday.',
    allergy: 'Coeliac — no gluten.',
    history: ['confirmed', 'seated', 'completed'],
    note: 'Booking requested',
  },
  {
    day: 2,
    slot: '18:45',
    party: 2,
    name: 'Petra Lindqvist',
    email: 'petra.lindqvist@example.test',
    phone: '+1 555 0215',
    notes: '',
    allergy: '',
    history: ['cancelled'],
    note: 'Cancelled by the guest',
  },
  {
    day: 0,
    slot: '20:15',
    party: 4,
    name: 'Marcus Reyes',
    email: 'marcus.reyes@example.test',
    phone: '+1 555 0216',
    notes: 'Arriving late from the theatre.',
    allergy: '',
    history: ['confirmed', 'no_show'],
    note: 'Booking requested',
  },
];

const SETTINGS: Record<string, string> = {
  restaurant_name: 'Ember & Ash',
  tagline: 'A candlelit tasting room in the old foundry district.',
  chef: 'Ines Ravel',
  chef_note:
    'We cook over fire because fire is the only honest heat. Nothing here is smoked for effect and nothing is plated for the photograph — the ember decides the timing, and we cook around it.',
  address: '14 Kiln Row, Foundry District',
  phone: '+1 555 0177',
  email: 'kitchen@emberandash.test',
  hours: 'Tuesday to Sunday, dinner from 5:30 pm until late. Closed Mondays.',
  service: 'Dinner only. Three seatings: 5:30 pm, 6:45 pm and 8:15 pm.',
  policy:
    'Tables are held for fifteen minutes. Cancellations inside twenty-four hours are charged at the full menu price, because the kitchen has already bought for it.',
  accessibility:
    'The room is step-free from the street, and the washrooms are on the same floor as the dining room.',
  notice: 'This is a demonstration restaurant built for the acceptance run. The kitchen, the menu and the guests are fictional.',
};

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export async function seed(): Promise<void> {
  await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    await client.query(
      `TRUNCATE rest_reservation_events, rest_reservations, rest_dish_availability,
                rest_menu_items, rest_menu_sections, rest_service_slots,
                rest_site_settings, rest_sessions, rest_staff CASCADE`,
    );

    const ownerHash = await hashPassword('DevOwner!2026');
    const managerHash = await hashPassword('DevManager!2026');
    const hostHash = await hashPassword('DevHost!2026');

    const staff = await client.query(
      `INSERT INTO rest_staff (email, password_hash, display_name, role)
       VALUES
         ('owner@ember.test',   $1, 'Ines Ravel',   'owner'),
         ('manager@ember.test', $2, 'Dana Okonkwo', 'manager'),
         ('host@ember.test',    $3, 'Tomas Bell',   'host')
       RETURNING id, email`,
      [ownerHash, managerHash, hostHash],
    );
    const ownerId = staff.rows[0].id as string;

    // Menu ------------------------------------------------------------------
    const sectionIds = new Map<string, string>();
    for (const section of SECTIONS) {
      const inserted = await client.query(
        `INSERT INTO rest_menu_sections (name, description, position)
         VALUES ($1, $2, $3) RETURNING id`,
        [section.name, section.description, section.position],
      );
      sectionIds.set(section.name, inserted.rows[0].id as string);
    }

    for (const [sectionName, items] of Object.entries(ITEMS)) {
      const sectionId = sectionIds.get(sectionName);
      if (!sectionId) continue;
      for (const [index, item] of items.entries()) {
        await client.query(
          `INSERT INTO rest_menu_items
             (section_id, slug, name, description, price_cents, allergens, dietary_tags, seed, position)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            sectionId,
            item.slug,
            item.name,
            item.description,
            item.price_cents,
            item.allergens,
            item.dietary_tags,
            item.seed,
            index,
          ],
        );
      }
    }

    // Availability ----------------------------------------------------------
    // Two dishes are sold out on one specific date, and one more is pre-order
    // only on another. The dish rows themselves are never touched.
    const soldOutDate = isoDate(addDays(new Date(), 3));
    for (const slug of ['ember-hare', 'ember-duck']) {
      await client.query(
        `INSERT INTO rest_dish_availability (menu_item_id, service_date, status, note)
         SELECT id, $2, 'sold_out', 'Sold out — the last of it went to the market this morning.'
         FROM rest_menu_items WHERE slug = $1`,
        [slug, soldOutDate],
      );
    }
    await client.query(
      `INSERT INTO rest_dish_availability (menu_item_id, service_date, status, note)
       SELECT id, $2, 'pre_order_only', 'Order by noon on the day before.'
       FROM rest_menu_items WHERE slug = $1`,
      ['ember-turbot', isoDate(addDays(new Date(), 5))],
    );

    // Service slots ---------------------------------------------------------
    const slotIds = new Map<string, string>();
    const today = new Date();
    for (let day = 0; day < SERVICE_DAYS; day += 1) {
      const date = isoDate(addDays(today, day));
      for (const slot of SLOT_TEMPLATE) {
        const inserted = await client.query(
          `INSERT INTO rest_service_slots (service_date, starts_at, capacity)
           VALUES ($1, $2::time, $3) RETURNING id`,
          [date, slot.starts_at, slot.capacity],
        );
        slotIds.set(`${date}|${slot.starts_at}`, inserted.rows[0].id as string);
      }
    }

    // Reservations ----------------------------------------------------------
    for (const reservation of RESERVATIONS) {
      const date = isoDate(addDays(today, reservation.day));
      const slotId = slotIds.get(`${date}|${reservation.slot}`);
      if (!slotId) continue;

      const reference = publicReference('EA');
      const cancelToken = randomBytes(16).toString('hex');
      const finalStatus = reservation.history.at(-1) ?? 'pending';

      const inserted = await client.query(
        `INSERT INTO rest_reservations
           (reference, cancel_token, service_date, slot_id, party_size, name, email, phone,
            notes, allergy_notes, status)
         VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id`,
        [
          reference,
          cancelToken,
          date,
          slotId,
          reservation.party,
          reservation.name,
          reservation.email,
          reservation.phone,
          reservation.notes,
          reservation.allergy,
          finalStatus,
        ],
      );
      const reservationId = inserted.rows[0].id as string;

      await client.query(
        `INSERT INTO rest_reservation_events (reservation_id, from_status, to_status, note)
         VALUES ($1, NULL, 'pending', $2)`,
        [reservationId, reservation.note],
      );

      let fromStatus = 'pending';
      for (const status of reservation.history) {
        await client.query(
          `INSERT INTO rest_reservation_events (reservation_id, from_status, to_status, note)
           VALUES ($1, $2, $3, $4)`,
          [reservationId, fromStatus, status, `Moved to ${status.replace('_', ' ')}`],
        );
        fromStatus = status;
      }

      // A cancelled booking releases its table again, so it must not count
      // towards the covers already taken.
      if (finalStatus !== 'cancelled') {
        await client.query(
          `UPDATE rest_service_slots SET booked = booked + $2 WHERE id = $1`,
          [slotId, reservation.party],
        );
      }
    }

    // Settings --------------------------------------------------------------
    for (const [key, value] of Object.entries(SETTINGS)) {
      await client.query(
        `INSERT INTO rest_site_settings (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value],
      );
    }

    process.stdout.write(
      `seeded restaurant scenario (owner ${ownerId}, sold out on ${soldOutDate})\n`,
    );
  });
}

if (process.argv[1]?.endsWith('seed.ts')) {
  seed()
    .then(() => process.exit(0))
    .catch((error) => {
      process.stderr.write(`seed failed: ${error instanceof Error ? error.message : error}\n`);
      process.exit(1);
    });
}
