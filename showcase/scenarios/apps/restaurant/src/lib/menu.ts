import { query, withDb } from '@/db';

/**
 * Menu read model.
 *
 * Notice there is no `WHERE status <> 'sold_out'` anywhere in this file. The
 * public menu omits a dish that is sold out for the service date, and that
 * rule is a row level security policy: the database refuses to return the row,
 * not the application remembering to filter it.
 *
 * The service date is published for the request as `app.service_date`, which
 * is what the policy compares against. The date is also passed as a query
 * parameter so the availability join is explicit for the staff role, which may
 * read every date.
 */

export type AvailabilityStatus = 'available' | 'sold_out' | 'pre_order_only';

export type MenuItem = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number | null;
  allergens: string[];
  dietary_tags: string[];
  seed: string;
  position: number;
  availability_status: AvailabilityStatus;
  availability_note: string | null;
};

export type MenuSection = {
  id: string;
  name: string;
  description: string;
  position: number;
  items: MenuItem[];
};

export type Dish = MenuItem & {
  section_id: string;
  section_name: string;
  section_description: string;
};

export type ServiceSlot = {
  id: string;
  service_date: string;
  starts_at: string;
  capacity: number;
  booked: number;
  status: 'open' | 'closed';
};

export type SiteSetting = { key: string; value: string };

type MenuRow = {
  section_id: string;
  section_name: string;
  section_description: string;
  section_position: number;
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number | null;
  allergens: string[];
  dietary_tags: string[];
  seed: string;
  position: number;
  availability_status: AvailabilityStatus | null;
  availability_note: string | null;
};

const MENU_SQL = `
  SELECT s.id AS section_id,
         s.name AS section_name,
         s.description AS section_description,
         s.position AS section_position,
         i.id, i.slug, i.name, i.description, i.price_cents, i.allergens,
         i.dietary_tags, i.seed, i.position,
         a.status AS availability_status,
         a.note AS availability_note
  FROM rest_menu_sections s
  JOIN rest_menu_items i ON i.section_id = s.id
  LEFT JOIN rest_dish_availability a
    ON a.menu_item_id = i.id
   AND a.service_date = $1::date
  ORDER BY s.position ASC, i.position ASC`;

const DISH_SQL = `
  SELECT s.id AS section_id,
         s.name AS section_name,
         s.description AS section_description,
         s.position AS section_position,
         i.id, i.slug, i.name, i.description, i.price_cents, i.allergens,
         i.dietary_tags, i.seed, i.position,
         a.status AS availability_status,
         a.note AS availability_note
  FROM rest_menu_items i
  JOIN rest_menu_sections s ON s.id = i.section_id
  LEFT JOIN rest_dish_availability a
    ON a.menu_item_id = i.id
   AND a.service_date = $2::date
  WHERE i.slug = $1`;

function toItem(row: MenuRow): MenuItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    price_cents: row.price_cents,
    allergens: row.allergens ?? [],
    dietary_tags: row.dietary_tags ?? [],
    seed: row.seed,
    position: row.position,
    availability_status: row.availability_status ?? 'available',
    availability_note: row.availability_note,
  };
}

function groupSections(rows: MenuRow[]): MenuSection[] {
  const sections = new Map<string, MenuSection>();
  for (const row of rows) {
    let section = sections.get(row.section_id);
    if (!section) {
      section = {
        id: row.section_id,
        name: row.section_name,
        description: row.section_description,
        position: row.section_position,
        items: [],
      };
      sections.set(row.section_id, section);
    }
    section.items.push(toItem(row));
  }
  return [...sections.values()];
}

/* -- public surface --------------------------------------------------------- */

/**
 * The published menu for one service date. A dish that is sold out on that
 * date is not in the result, because the row policy hides it.
 */
export async function listMenu(serviceDate: string): Promise<MenuSection[]> {
  return withDb('rest_anon', async (client) => {
    await client.query(`SELECT set_config('app.service_date', $1, true)`, [serviceDate]);
    const result = await client.query<MenuRow>(MENU_SQL, [serviceDate]);
    return groupSections(result.rows);
  });
}

export async function getDish(slug: string, serviceDate: string): Promise<Dish | null> {
  return withDb('rest_anon', async (client) => {
    await client.query(`SELECT set_config('app.service_date', $1, true)`, [serviceDate]);
    const result = await client.query<MenuRow>(DISH_SQL, [slug, serviceDate]);
    const row = result.rows[0];
    if (!row) return null;
    return {
      ...toItem(row),
      section_id: row.section_id,
      section_name: row.section_name,
      section_description: row.section_description,
    };
  });
}

/**
 * The open seatings on one date. `status = 'open'` is a presentation rule
 * rather than a secret, so it is filtered here; nothing about the guest book
 * depends on it.
 */
export async function listOpenSlots(serviceDate: string): Promise<ServiceSlot[]> {
  return query<ServiceSlot>(
    'rest_anon',
    `SELECT id, service_date::text AS service_date,
            to_char(starts_at, 'HH24:MI') AS starts_at,
            capacity, booked, status
     FROM rest_service_slots
     WHERE service_date = $1::date AND status = 'open'
     ORDER BY starts_at ASC`,
    [serviceDate],
  );
}

export async function listSlots(serviceDate: string): Promise<ServiceSlot[]> {
  return query<ServiceSlot>(
    'rest_anon',
    `SELECT id, service_date::text AS service_date,
            to_char(starts_at, 'HH24:MI') AS starts_at,
            capacity, booked, status
     FROM rest_service_slots
     WHERE service_date = $1::date
     ORDER BY starts_at ASC`,
    [serviceDate],
  );
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await query<SiteSetting>('rest_anon', `SELECT key, value FROM rest_site_settings`);
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

/* -- staff surface ---------------------------------------------------------- */

/**
 * The whole menu, including dishes that are sold out on the given date. Staff
 * need to see what is off, which is exactly what the public may not.
 */
export async function listStaffMenu(serviceDate: string): Promise<MenuSection[]> {
  return withDb('rest_staff', async (client) => {
    const result = await client.query<MenuRow>(MENU_SQL, [serviceDate]);
    return groupSections(result.rows);
  });
}

export async function listStaffSlots(serviceDate: string): Promise<ServiceSlot[]> {
  return query<ServiceSlot>(
    'rest_staff',
    `SELECT id, service_date::text AS service_date,
            to_char(starts_at, 'HH24:MI') AS starts_at,
            capacity, booked, status
     FROM rest_service_slots
     WHERE service_date = $1::date
     ORDER BY starts_at ASC`,
    [serviceDate],
    { appRole: 'rest_staff' },
  );
}
