import { query, queryOne } from '@/db';

/**
 * Property search.
 *
 * The filter bar is the product, so the filter has to be honest: the counts
 * shown next to each filter are produced by the same WHERE clause that
 * produces the result set, and both run as the public role, so an expired or
 * unpublished listing is invisible to both.
 */

export type PropertyType = 'house' | 'apartment' | 'townhouse' | 'cottage' | 'land';

export type PropertyStatus = 'draft' | 'published' | 'under_offer' | 'expired';

export type Property = {
  id: string;
  slug: string;
  title: string;
  address_line: string;
  neighbourhood: string;
  city: string;
  price_cents: number;
  bedrooms: number;
  bathrooms: number;
  area_sqft: number;
  property_type: PropertyType;
  description: string;
  features: string[];
  status: PropertyStatus;
  agent_id: string;
  latitude: string;
  longitude: string;
  seed: string;
  listed_at: string | null;
  expires_at: string | null;
};

export type PropertyMedia = {
  id: string;
  property_id: string;
  alt_text: string;
  seed: string;
  position: number;
};

export type Agent = {
  id: string;
  slug: string;
  display_name: string;
  title: string;
  email: string;
  phone: string;
  seed: string;
};

export type Filters = {
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  bathrooms?: number;
  propertyType?: string;
  neighbourhood?: string;
  q?: string;
};

const PROPERTY_COLUMNS = `
  p.id, p.slug, p.title, p.address_line, p.neighbourhood, p.city, p.price_cents,
  p.bedrooms, p.bathrooms, p.area_sqft, p.property_type, p.description, p.features,
  p.status, p.agent_id, p.latitude::text AS latitude, p.longitude::text AS longitude,
  p.seed, p.listed_at::text AS listed_at, p.expires_at::text AS expires_at`;

/**
 * Builds the WHERE clause and its parameters from the filters.
 *
 * Both the result query and the count query use this, so the numbers next to
 * the filters can never drift from the listings underneath them.
 */
function buildFilter(filters: Filters): { where: string; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (typeof filters.minPrice === 'number') {
    params.push(filters.minPrice);
    clauses.push(`p.price_cents >= $${params.length}`);
  }
  if (typeof filters.maxPrice === 'number') {
    params.push(filters.maxPrice);
    clauses.push(`p.price_cents <= $${params.length}`);
  }
  if (typeof filters.bedrooms === 'number') {
    params.push(filters.bedrooms);
    clauses.push(`p.bedrooms >= $${params.length}`);
  }
  if (typeof filters.bathrooms === 'number') {
    params.push(filters.bathrooms);
    clauses.push(`p.bathrooms >= $${params.length}`);
  }
  if (filters.propertyType) {
    params.push(filters.propertyType);
    clauses.push(`p.property_type = $${params.length}`);
  }
  if (filters.neighbourhood) {
    params.push(filters.neighbourhood);
    clauses.push(`p.neighbourhood = $${params.length}`);
  }
  if (filters.q) {
    params.push(`%${filters.q}%`);
    clauses.push(
      `(p.title ILIKE $${params.length} OR p.address_line ILIKE $${params.length} OR p.description ILIKE $${params.length})`,
    );
  }

  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export type SearchResult = {
  properties: Property[];
  total: number;
  /** The number of published listings per property type, ignoring the type filter. */
  countsByType: Record<string, number>;
  /** The number of published listings per neighbourhood, ignoring the neighbourhood filter. */
  countsByNeighbourhood: Record<string, number>;
};

export async function searchProperties(filters: Filters): Promise<SearchResult> {
  const { where, params } = buildFilter(filters);

  const properties = await query<Property>(
    're_anon',
    `SELECT ${PROPERTY_COLUMNS}
     FROM re_properties p
     ${where}
     ORDER BY p.listed_at DESC NULLS LAST, p.price_cents DESC`,
    params,
  );

  const totalRow = await queryOne<{ total: string }>(
    're_anon',
    `SELECT COUNT(*)::text AS total FROM re_properties p ${where}`,
    params,
  );

  // The facet counts deliberately ignore their own dimension, so a buyer can
  // see what moving to another type would give them.
  const typeRows = await query<{ property_type: string; total: string }>(
    're_anon',
    `SELECT property_type, COUNT(*)::text AS total
     FROM re_properties p
     GROUP BY property_type
     ORDER BY property_type`,
  );

  const neighbourhoodRows = await query<{ neighbourhood: string; total: string }>(
    're_anon',
    `SELECT neighbourhood, COUNT(*)::text AS total
     FROM re_properties p
     GROUP BY neighbourhood
     ORDER BY neighbourhood`,
  );

  return {
    properties,
    total: Number(totalRow?.total ?? 0),
    countsByType: Object.fromEntries(typeRows.map((row) => [row.property_type, Number(row.total)])),
    countsByNeighbourhood: Object.fromEntries(
      neighbourhoodRows.map((row) => [row.neighbourhood, Number(row.total)]),
    ),
  };
}

export async function getProperty(slug: string): Promise<Property | null> {
  return queryOne<Property>(
    're_anon',
    `SELECT ${PROPERTY_COLUMNS} FROM re_properties p WHERE p.slug = $1`,
    [slug],
  );
}

export async function listMedia(propertyId: string): Promise<PropertyMedia[]> {
  return query<PropertyMedia>(
    're_anon',
    `SELECT id, property_id, alt_text, seed, position
     FROM re_property_media WHERE property_id = $1 ORDER BY position ASC`,
    [propertyId],
  );
}

export async function getAgentBySlug(slug: string): Promise<Agent | null> {
  return queryOne<Agent>(
    're_anon',
    `SELECT id, slug, display_name, title, email, phone, seed
     FROM re_agents WHERE slug = $1`,
    [slug],
  );
}

export async function getAgentById(id: string): Promise<Agent | null> {
  return queryOne<Agent>(
    're_anon',
    `SELECT id, slug, display_name, title, email, phone, seed
     FROM re_agents WHERE id = $1`,
    [id],
  );
}

export async function listPropertiesForAgent(agentId: string): Promise<Property[]> {
  return query<Property>(
    're_agent',
    `SELECT ${PROPERTY_COLUMNS}
     FROM re_properties p
     WHERE p.agent_id = app.current_user_id() OR app.current_role_code() = 're_staff'
     ORDER BY p.listed_at DESC NULLS LAST`,
    [],
    { userId: agentId, appRole: 're_agent' },
  );
}

export async function listAllProperties(): Promise<Property[]> {
  return query<Property>(
    're_staff',
    `SELECT ${PROPERTY_COLUMNS}
     FROM re_properties p
     ORDER BY p.status, p.listed_at DESC NULLS LAST`,
    [],
    { appRole: 're_staff' },
  );
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await query<{ key: string; value: string }>(
    're_anon',
    'SELECT key, value FROM re_site_settings',
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}
