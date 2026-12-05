import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING, query, queryOne } from '@/db';
import { runMigrations } from '@/db/migrate';
import { seed } from '@/db/seed';
import { getSessionAgent, signIn } from '@/lib/auth';
import { getProperty, listAllProperties, searchProperties } from '@/lib/properties';
import { listAgentViewings, requestViewing, saveSearch } from '@/lib/viewings';

/**
 * Scenario E acceptance tests — Archetype 14 (Real estate).
 *
 * A property platform has no commerce model, filters whose counts cannot drift
 * from the result set, expired listings that are gone for the public but still
 * on the staff pipeline, and leads that belong to exactly one agent.
 */

beforeAll(async () => {
  await runMigrations();
  await seed();
});

afterAll(async () => {
  await query('re_anon', 'select 1');
});

describe('archetype fit — a property platform has no commerce model', () => {
  it('contains no product, variant, cart, order, payment or coupon tables', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 're_%'`,
      );
      return result.rows;
    });

    const names = rows.map((row) => row.table_name);
    expect(names.length).toBeGreaterThan(0);

    for (const table of [
      'products',
      'product_variants',
      'variants',
      'carts',
      'cart_items',
      'orders',
      'order_items',
      'payments',
      'coupons',
      'inventory',
      'shipments',
    ]) {
      expect(names).not.toContain(`re_${table}`);
    }
  });

  it('does model properties, agents and viewings instead', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 're_%'
           AND table_name IN ('re_properties', 're_agents', 're_viewings')`,
      );
      return result.rows;
    });
    expect(rows.map((row) => row.table_name).sort()).toEqual([
      're_agents',
      're_properties',
      're_viewings',
    ]);
  });
});

describe('the filter counts cannot drift from the result set', () => {
  it('reports a total equal to the number of listings returned', async () => {
    const result = await searchProperties({});
    expect(result.total).toBe(result.properties.length);
  });

  it('counts the type facet over the same population the results come from', async () => {
    const result = await searchProperties({});
    const summed = Object.values(result.countsByType).reduce((sum, value) => sum + value, 0);
    expect(summed).toBe(result.total);
  });

  it('narrows the result set when a filter is applied', async () => {
    const all = await searchProperties({});
    const houses = await searchProperties({ propertyType: 'house' });

    expect(houses.properties.length).toBeLessThan(all.properties.length);
    expect(houses.total).toBe(houses.properties.length);
    for (const property of houses.properties) {
      expect(property.property_type).toBe('house');
    }
  });

  it('applies a price band to both the results and the count', async () => {
    const result = await searchProperties({ maxPrice: 60_000_000 });
    expect(result.total).toBe(result.properties.length);
    for (const property of result.properties) {
      expect(property.price_cents).toBeLessThanOrEqual(60_000_000);
    }
  });
});

describe('publication gates what the public can see', () => {
  it('hides an expired listing from the public', async () => {
    const expired = await getProperty('the-closed-listing');
    expect(expired).toBeNull();
  });

  it('hides a draft listing from the public', async () => {
    const draft = await getProperty('the-unpublished-listing');
    expect(draft).toBeNull();
  });

  it('keeps the expired listing on the staff pipeline', async () => {
    const all = await listAllProperties();
    expect(all.map((property) => property.slug)).toContain('the-closed-listing');
    expect(all.map((property) => property.slug)).toContain('the-unpublished-listing');
  });
});

describe('a lead belongs to exactly one agent', () => {
  it('does not let one agent read another agent’s leads', async () => {
    const mira = await signIn('agent@northquay.test', 'DevAgent!2026');
    const devon = await signIn('devon@northquay.test', 'DevAgent!2026');
    expect(mira).not.toBeNull();
    expect(devon).not.toBeNull();

    const miraLeads = await listAgentViewings(mira!.user.id);
    const devonLeads = await listAgentViewings(devon!.user.id);

    expect(miraLeads.length).toBeGreaterThan(0);
    expect(devonLeads.length).toBeGreaterThan(0);

    const miraAgentId = mira!.user.id;
    const devonAgentId = devon!.user.id;
    expect(miraAgentId).not.toBe(devonAgentId);

    for (const lead of miraLeads) expect(lead.agent_id).toBe(miraAgentId);
    for (const lead of devonLeads) expect(lead.agent_id).toBe(devonAgentId);
  });
});

describe('viewing requests', () => {
  it('rejects an invalid request', async () => {
    const result = await requestViewing({ name: 'x' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('invalid');
  });

  it('refuses a viewing on a property the public cannot see', async () => {
    const unpublished = await queryOne<{ id: string }>(
      're_staff',
      "SELECT id FROM re_properties WHERE slug = 'the-unpublished-listing'",
      [],
      { appRole: 're_staff' },
    );
    expect(unpublished).not.toBeNull();

    const result = await requestViewing({
      propertyId: unpublished!.id,
      name: 'Dana Poole',
      email: 'dana@example.test',
      phone: '+1 555 0199',
      requestedDate: '2026-12-22',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('not_found');
  });

  it('creates a lead against a published property', async () => {
    const published = await getProperty('the-lantern-house');
    expect(published).not.toBeNull();

    const result = await requestViewing({
      propertyId: published!.id,
      name: 'Dana Poole',
      email: 'dana@example.test',
      phone: '+1 555 0199',
      requestedDate: '2026-12-22',
      message: 'Any afternoon works.',
    });
    expect(result.ok).toBe(true);
  });

  it('rate limits repeated requests from one address', async () => {
    const published = await getProperty('the-long-room');
    const results = [];
    for (let i = 0; i < 7; i += 1) {
      results.push(
        await requestViewing({
          propertyId: published!.id,
          name: 'Flood Test',
          email: 'flood@example.test',
          phone: '+1 555 0170',
          requestedDate: '2026-12-23',
        }),
      );
    }
    expect(results.filter((result) => result.ok).length).toBe(5);
    expect(results.filter((result) => !result.ok).length).toBe(2);
  });
});

describe('saved searches', () => {
  it('stores the criteria it was given', async () => {
    const result = await saveSearch({
      email: 'watcher@example.test',
      filters: { type: 'house', maxPrice: '200000000' },
    });
    expect(result.ok).toBe(true);

    const row = await queryOne<{ criteria: Record<string, unknown> }>(
      're_owner',
      "SELECT criteria FROM re_saved_searches WHERE visitor_email = 'watcher@example.test'",
      [],
      { appRole: 're_owner' },
    );
    expect(row?.criteria).toMatchObject({ type: 'house' });
  });

  it('rejects a malformed address', async () => {
    const result = await saveSearch({ email: 'not-an-email', filters: {} });
    expect(result.ok).toBe(false);
  });
});

describe('agent authentication', () => {
  it('rejects a wrong password', async () => {
    expect(await signIn('agent@northquay.test', 'wrong')).toBeNull();
  });

  it('creates a session that resolves back to the agent', async () => {
    const session = await signIn('agent@northquay.test', 'DevAgent!2026');
    expect(session).not.toBeNull();
    const agent = await getSessionAgent(session!.token);
    expect(agent?.email).toBe('agent@northquay.test');
  });

  it('does not resolve a made-up session token', async () => {
    expect(await getSessionAgent('not-a-real-token')).toBeNull();
  });
});
