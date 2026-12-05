import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING, query, queryOne } from '@/db';
import { runMigrations } from '@/db/migrate';
import { seed } from '@/db/seed';
import { getPublishedProject, listPublishedProjects } from '@/lib/projects';
import { listContactMessages, submitContactMessage } from '@/lib/messages';
import { getSessionUser, signIn } from '@/lib/auth';

/**
 * Scenario F acceptance tests — Archetype 9 (Portfolios).
 *
 * The point of these assertions is not that the site renders. It is that a
 * portfolio behaves like a portfolio: no commerce model anywhere, drafts
 * invisible to the public, enquiries private to the studio, and a contact form
 * that validates and rate limits on the server.
 */

beforeAll(async () => {
  await runMigrations();
  await seed();
});

afterAll(async () => {
  await query('pf_anon', 'select 1');
});

describe('archetype fit — a portfolio has no commerce model', () => {
  it('contains no product, variant, cart, order, inventory or payment tables', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 'pf_%'`,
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
      'coupons',
      'shipments',
      'reviews',
    ];
    for (const table of forbidden) {
      expect(names).not.toContain(`pf_${table}`);
    }
  });
});

describe('public visibility is enforced by row level security', () => {
  it('does not return a draft project to an anonymous visitor', async () => {
    const draft = await getPublishedProject('unfinished-draft');
    expect(draft).toBeNull();
  });

  it('returns a published project to an anonymous visitor', async () => {
    const published = await getPublishedProject('harbour-lines');
    expect(published).not.toBeNull();
    expect(published?.title).toBe('Harbour Lines');
  });

  it('never lists a draft in the public index', async () => {
    const projects = await listPublishedProjects();
    const slugs = projects.map((project) => project.slug);
    expect(slugs).toContain('harbour-lines');
    expect(slugs).not.toContain('unfinished-draft');
    expect(slugs.length).toBe(4);
  });

  it('lets the studio role see drafts', async () => {
    const rows = await query<{ slug: string }>(
      'pf_staff',
      'SELECT slug FROM pf_projects ORDER BY slug',
      [],
      { appRole: 'pf_staff' },
    );
    const slugs = rows.map((row) => row.slug);
    expect(slugs).toContain('unfinished-draft');
  });
});

describe('enquiries are private to the studio', () => {
  it('shows an anonymous visitor no enquiries at all', async () => {
    const rows = await query<{ id: string }>('pf_anon', 'SELECT id FROM pf_contact_messages');
    expect(rows).toEqual([]);
  });

  it('accepts a valid message from the public form', async () => {
    const result = await submitContactMessage({
      name: 'Robin Vale',
      email: 'robin@example.test',
      message: 'We need a new identity for a coastal museum.',
      budget: '£15k',
    });
    expect(result.ok).toBe(true);

    const messages = await listContactMessages();
    expect(messages.some((message) => message.email === 'robin@example.test')).toBe(true);
  });

  it('rejects a message that fails validation', async () => {
    const result = await submitContactMessage({ name: 'x', email: 'not-an-email', message: 'hi' });
    expect(result.ok).toBe(false);
  });

  it('drops a honeypot submission without storing it', async () => {
    const before = (await listContactMessages()).length;
    const result = await submitContactMessage({
      name: 'Spam Bot',
      email: 'bot@spam.test',
      message: 'Buy cheap backlinks for your website right now.',
      company: 'Acme Spam Co',
    });
    expect(result.ok).toBe(true);
    const after = (await listContactMessages()).length;
    expect(after).toBe(before);
  });

  it('rate limits repeated submissions from one address', async () => {
    const email = 'flood@example.test';
    const results = [];
    for (let i = 0; i < 7; i += 1) {
      results.push(
        await submitContactMessage({
          name: 'Flood Test',
          email,
          message: 'A message long enough to pass validation.',
        }),
      );
    }
    const accepted = results.filter((result) => result.ok).length;
    const rejected = results.filter((result) => !result.ok).length;
    expect(accepted).toBe(5);
    expect(rejected).toBe(2);
  });
});

describe('studio authentication', () => {
  it('rejects a wrong password', async () => {
    const result = await signIn('owner@aldenrowe.test', 'definitely-wrong');
    expect(result).toBeNull();
  });

  it('creates a session for the seeded owner', async () => {
    const result = await signIn('owner@aldenrowe.test', 'DevOwner!2026');
    expect(result).not.toBeNull();
    expect(result?.user.role).toBe('owner');

    const session = await getSessionUser(result!.token);
    expect(session?.email).toBe('owner@aldenrowe.test');
  });

  it('does not resolve a session for a made-up token', async () => {
    const session = await getSessionUser('not-a-real-token');
    expect(session).toBeNull();
  });

  it('does not let the anonymous role read the owners table', async () => {
    await expect(query('pf_anon', 'SELECT email FROM pf_owners')).rejects.toThrow();
  });
});

describe('site settings', () => {
  it('are readable by the public', async () => {
    const row = await queryOne<{ value: string }>(
      'pf_anon',
      "SELECT value FROM pf_site_settings WHERE key = 'studio_name'",
    );
    expect(row?.value).toBe('Alden Rowe');
  });
});
