import { query, queryOne } from '@/db';

/**
 * The catalogue.
 *
 * The maker card — name, location, a one-line practice statement — appears on
 * every listing, every review and every maker page. It is the device that
 * tells a buyer they are looking at a person, not a SKU.
 */

export type Maker = {
  id: string;
  slug: string;
  shop_name: string;
  practice: string;
  location: string;
  category: string;
  accent: string;
  commission_bps: number;
  status: 'pending' | 'verified' | 'suspended';
};

export type Listing = {
  id: string;
  seller_id: string;
  slug: string;
  title: string;
  description: string;
  craft: string;
  materials: string;
  price_cents: number;
  currency: string;
  lead_time_days: number;
  status: 'draft' | 'in_review' | 'published' | 'sold_out' | 'removed';
  seed: string;
};

export type ListingWithMaker = Listing & {
  shop_name: string;
  practice: string;
  location: string;
  accent: string;
  maker_slug: string;
};

export type ListingImage = {
  id: string;
  listing_id: string;
  alt_text: string;
  seed: string;
  position: number;
};

export type CatalogueFilters = {
  craft?: string;
  maxPrice?: number;
  maker?: string;
  q?: string;
};

const LISTING_COLUMNS = `
  l.id, l.seller_id, l.slug, l.title, l.description, l.craft, l.materials,
  l.price_cents, l.currency, l.lead_time_days, l.status, l.seed`;

export async function listListings(
  filters: CatalogueFilters = {},
): Promise<ListingWithMaker[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filters.craft) {
    params.push(filters.craft);
    clauses.push(`l.craft = $${params.length}`);
  }
  if (typeof filters.maxPrice === 'number') {
    params.push(filters.maxPrice);
    clauses.push(`l.price_cents <= $${params.length}`);
  }
  if (filters.maker) {
    params.push(filters.maker);
    clauses.push(`s.slug = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${filters.q}%`);
    clauses.push(`(l.title ILIKE $${params.length} OR l.description ILIKE $${params.length})`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  return query<ListingWithMaker>(
    'mk_anon',
    `SELECT ${LISTING_COLUMNS},
            s.shop_name, s.practice, s.location, s.accent, s.slug AS maker_slug
     FROM mk_listings l
     JOIN mk_sellers s ON s.id = l.seller_id
     ${where}
     ORDER BY l.created_at DESC`,
    params,
  );
}

export async function getListing(slug: string): Promise<ListingWithMaker | null> {
  return queryOne<ListingWithMaker>(
    'mk_anon',
    `SELECT ${LISTING_COLUMNS},
            s.shop_name, s.practice, s.location, s.accent, s.slug AS maker_slug
     FROM mk_listings l
     JOIN mk_sellers s ON s.id = l.seller_id
     WHERE l.slug = $1`,
    [slug],
  );
}

export async function listImages(listingId: string): Promise<ListingImage[]> {
  return query<ListingImage>(
    'mk_anon',
    `SELECT id, listing_id, alt_text, seed, position
     FROM mk_listing_images WHERE listing_id = $1 ORDER BY position ASC`,
    [listingId],
  );
}

export async function listMakers(): Promise<Maker[]> {
  return query<Maker>(
    'mk_anon',
    `SELECT id, slug, shop_name, practice, location, category, accent, commission_bps, status
     FROM mk_sellers ORDER BY shop_name ASC`,
  );
}

export async function getMakerBySlug(slug: string): Promise<Maker | null> {
  return queryOne<Maker>(
    'mk_anon',
    `SELECT id, slug, shop_name, practice, location, category, accent, commission_bps, status
     FROM mk_sellers WHERE slug = $1`,
    [slug],
  );
}

export async function listCrafts(): Promise<string[]> {
  const rows = await query<{ craft: string }>(
    'mk_anon',
    'SELECT DISTINCT craft FROM mk_listings ORDER BY craft ASC',
  );
  return rows.map((row) => row.craft);
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await query<{ key: string; value: string }>(
    'mk_anon',
    'SELECT key, value FROM mk_site_settings',
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

/* -- seller and operator surfaces -------------------------------------------- */

export async function listSellerListings(sellerMemberId: string): Promise<Listing[]> {
  return query<Listing>(
    'mk_seller',
    `SELECT ${LISTING_COLUMNS}
     FROM mk_listings l
     WHERE l.seller_id = app.current_seller_id() OR app.current_role_code() = 'mk_staff'
     ORDER BY l.created_at DESC`,
    [],
    { userId: sellerMemberId, appRole: 'mk_seller' },
  );
}

export async function listAllListings(): Promise<Listing[]> {
  return query<Listing>(
    'mk_staff',
    `SELECT ${LISTING_COLUMNS} FROM mk_listings l ORDER BY l.created_at DESC`,
    [],
    { appRole: 'mk_staff' },
  );
}

export async function listAllMakers(): Promise<Maker[]> {
  return query<Maker>(
    'mk_staff',
    `SELECT id, slug, shop_name, practice, location, category, accent, commission_bps, status
     FROM mk_sellers ORDER BY shop_name ASC`,
    [],
    { appRole: 'mk_staff' },
  );
}
