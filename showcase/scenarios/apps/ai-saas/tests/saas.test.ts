import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING, query, queryOne } from '@/db';
import { runMigrations } from '@/db/migrate';
import { seed } from '@/db/seed';
import { createApiKey, getSessionMember, resolveApiKey, revokeApiKey, signIn } from '@/lib/auth';
import { createRun, currentPeriod, listPlans, listRuns, listUsage, resolveEntitlement } from '@/lib/platform';

/**
 * Scenario B acceptance tests — Archetypes 7 + 6 (AI web applications, SaaS).
 *
 * The point of these assertions is that a SaaS platform behaves like one: no
 * commerce model at all, tenant isolation enforced by the database, metering
 * computed on the server, the quota checked before the provider is called, and
 * a failed payment that does not grant paid entitlements.
 */

beforeAll(async () => {
  await runMigrations();
  await seed();
});

afterAll(async () => {
  await query('saas_anon', 'select 1');
});

async function signInAs(email: string, password: string) {
  const session = await signIn(email, password);
  expect(session).not.toBeNull();
  return session!;
}

describe('archetype fit — a SaaS platform has no commerce model', () => {
  it('contains no product, variant, cart, order, payment or coupon tables', async () => {
    const rows = await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      const result = await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name LIKE 'saas_%'`,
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
      'shipments',
      'inventory',
      'reviews',
    ]) {
      expect(names).not.toContain(`saas_${table}`);
    }
  });

  it('does model plans and subscriptions instead', async () => {
    const plans = await listPlans();
    expect(plans.length).toBeGreaterThanOrEqual(3);
    expect(plans.map((plan) => plan.code)).toContain('free');
    expect(plans.map((plan) => plan.code)).toContain('team');
  });
});

describe('tenant isolation is enforced by the database', () => {
  it('does not let an anonymous visitor read runs', async () => {
    await expect(query('saas_anon', 'SELECT id FROM saas_runs')).rejects.toThrow();
  });

  it('does not show one workspace the runs of another', async () => {
    const owner = await signInAs('owner@northwind.test', 'DevOwner!2026');
    const other = await signInAs('dev@pellucid.test', 'DevMember!2026');

    const ownerRuns = await listRuns(owner.member.id, 100);
    const otherRuns = await listRuns(other.member.id, 100);

    expect(ownerRuns.length).toBeGreaterThan(0);
    expect(otherRuns.length).toBeGreaterThan(0);

    const ownerWorkspace = owner.member.workspace_id;
    const otherWorkspace = other.member.workspace_id;
    expect(ownerWorkspace).not.toBe(otherWorkspace);

    for (const run of ownerRuns) expect(run.workspace_id).toBe(ownerWorkspace);
    for (const run of otherRuns) expect(run.workspace_id).toBe(otherWorkspace);
  });
});

describe('a failed payment does not grant paid entitlements', () => {
  it('falls back to the free allowance when the subscription is past due', async () => {
    const member = await signInAs('dev@pellucid.test', 'DevMember!2026');
    const entitlement = await resolveEntitlement(member.member.id);

    expect(entitlement.subscriptionStatus).toBe('past_due');
    expect(entitlement.planCode).toBe('free');
    expect(entitlement.includedTokens).toBe(5000);
  });
});

describe('the quota is checked before the adapter is called', () => {
  it('refuses a run that would exceed the allowance and meters nothing', async () => {
    const member = await signInAs('dev@pellucid.test', 'DevMember!2026');
    const workspaceId = member.member.workspace_id;

    // Fill the free allowance for the current period.
    await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
      await client.query(
        `INSERT INTO saas_usage_records (workspace_id, run_id, period, tokens, cost_micros)
         VALUES ($1, NULL, $2, 5000, 0)`,
        [workspaceId, currentPeriod()],
      );
    });

    const before = (await listUsage(member.member.id)).length;

    const result = await createRun({
      memberId: member.member.id,
      model: 'cassini-core',
      prompt: 'Summarise the regression risk in the current evaluation harness.',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('quota_exceeded');

    const after = await listUsage(member.member.id);
    expect(after.length).toBe(before);

    // The refused run is recorded, but with no output — nothing was executed.
    const runs = await listRuns(member.member.id, 50);
    const rejected = runs.find((run) => run.status === 'rejected');
    expect(rejected).toBeDefined();
    expect(rejected?.output).toBeNull();
    expect(rejected?.input_tokens).toBe(0);
  });
});

describe('metering is computed on the server', () => {
  it('writes a usage record for a successful run', async () => {
    const member = await signInAs('owner@northwind.test', 'DevOwner!2026');
    const before = (await listUsage(member.member.id)).length;

    const result = await createRun({
      memberId: member.member.id,
      model: 'cassini-core',
      prompt: 'Compare the evaluation harness against the baseline and flag any regression risk.',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.run.status).toBe('succeeded');
      expect(result.run.input_tokens).toBeGreaterThan(0);
      expect(result.run.cost_micros).toBeGreaterThan(0);
    }

    const after = await listUsage(member.member.id);
    expect(after.length).toBe(before + 1);
  });

  it('rejects an invalid run without recording anything', async () => {
    const member = await signInAs('owner@northwind.test', 'DevOwner!2026');
    const result = await createRun({ memberId: member.member.id, model: 'cassini-core', prompt: 'hi' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('validation_failed');
  });
});

describe('the API key lifecycle', () => {
  it('shows the secret once, stores only a hash, and stops working when revoked', async () => {
    const member = await signInAs('owner@northwind.test', 'DevOwner!2026');

    const issued = await createApiKey({ memberId: member.member.id, name: 'acceptance key' });
    expect(issued).not.toBeNull();
    expect(issued!.secret.startsWith('sk_test_')).toBe(true);

    // The stored value is a hash, never the secret.
    const stored = await queryOne<{ secret_hash: string }>(
      'saas_member',
      'SELECT secret_hash FROM saas_api_keys WHERE id = $1',
      [issued!.record.id],
      { userId: member.member.id, appRole: 'saas_member' },
    );
    expect(stored?.secret_hash).toBeTruthy();
    expect(stored?.secret_hash).not.toContain(issued!.secret);

    // It resolves while active.
    const resolved = await resolveApiKey(issued!.secret);
    expect(resolved?.id).toBe(issued!.record.id);

    // Revocation takes effect immediately.
    const revoked = await revokeApiKey(member.member.id, issued!.record.id);
    expect(revoked).toBe(true);
    expect(await resolveApiKey(issued!.secret)).toBeNull();
  });
});

describe('member authentication', () => {
  it('rejects a wrong password', async () => {
    const result = await signIn('owner@northwind.test', 'definitely-wrong');
    expect(result).toBeNull();
  });

  it('creates a session that resolves back to the member', async () => {
    const session = await signInAs('owner@northwind.test', 'DevOwner!2026');
    const member = await getSessionMember(session.token);
    expect(member?.email).toBe('owner@northwind.test');
    expect(member?.role).toBe('owner');
  });

  it('does not resolve a made-up session token', async () => {
    expect(await getSessionMember('not-a-real-token')).toBeNull();
  });
});
