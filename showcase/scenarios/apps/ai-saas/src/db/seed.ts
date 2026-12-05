import { hashPassword } from '@sc/app-core/session';
import { withAdmin } from '@sc/db-core/migrate';
import { ADMIN_CONNECTION_STRING } from './index';

/**
 * Synthetic seed data for the AI SaaS scenario.
 *
 * Two workspaces, two plans, a handful of members and a short run history.
 * Every name and metric here is invented for the acceptance run.
 */

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    price_cents: 0,
    included_tokens: 5000,
    description: '5,000 tokens a month, one member, the core model.',
    sort_order: 0,
  },
  {
    code: 'team',
    name: 'Team',
    price_cents: 4900,
    included_tokens: 250000,
    description: '250,000 tokens a month, five members, the fast model included.',
    sort_order: 1,
  },
  {
    code: 'scale',
    name: 'Scale',
    price_cents: 19900,
    included_tokens: 2000000,
    description: 'Two million tokens a month, unlimited members, the long model included.',
    sort_order: 2,
  },
];

const SETTINGS: Record<string, string> = {
  product_name: 'Cassini',
  product_tagline: 'An evaluation workspace for teams that ship on evidence.',
  adapter_mode: 'test',
  adapter_note:
    'No model provider is configured in this environment. Runs are executed by a deterministic local test adapter.',
};

export async function seed(): Promise<void> {
  await withAdmin(ADMIN_CONNECTION_STRING, async (client) => {
    await client.query(
      'TRUNCATE saas_usage_records, saas_runs, saas_api_keys, saas_subscriptions, saas_sessions, saas_members, saas_workspaces, saas_plans, saas_site_settings RESTART IDENTITY CASCADE',
    );

    for (const plan of PLANS) {
      await client.query(
        `INSERT INTO saas_plans (code, name, price_cents, included_tokens, description, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          plan.code,
          plan.name,
          plan.price_cents,
          plan.included_tokens,
          plan.description,
          plan.sort_order,
        ],
      );
    }

    const passwordHash = await hashPassword('DevOwner!2026');
    const memberPasswordHash = await hashPassword('DevMember!2026');

    const workspaceA = await client.query<{ id: string }>(
      `INSERT INTO saas_workspaces (slug, name, contact_email, subscription_status, plan_code)
       VALUES ('northwind-labs', 'Northwind Labs', 'ops@northwind.test', 'active', 'team')
       RETURNING id`,
    );
    const workspaceB = await client.query<{ id: string }>(
      `INSERT INTO saas_workspaces (slug, name, contact_email, subscription_status, plan_code)
       VALUES ('pellucid-ai', 'Pellucid AI', 'hello@pellucid.test', 'past_due', 'team')
       RETURNING id`,
    );

    const memberA = await client.query<{ id: string }>(
      `INSERT INTO saas_members (workspace_id, email, display_name, role, password_hash)
       VALUES ($1, 'owner@northwind.test', 'Ada Ruiz', 'owner', $2)
       RETURNING id`,
      [workspaceA.rows[0].id, passwordHash],
    );
    const memberB = await client.query<{ id: string }>(
      `INSERT INTO saas_members (workspace_id, email, display_name, role, password_hash)
       VALUES ($1, 'dev@pellucid.test', 'Bo Nkemi', 'developer', $2)
       RETURNING id`,
      [workspaceB.rows[0].id, memberPasswordHash],
    );

    const period = `${new Date().getUTCFullYear()}-${String(new Date().getUTCMonth() + 1).padStart(2, '0')}`;
    const periodStart = `${period}-01`;
    const periodEnd = `${period}-28`;

    await client.query(
      `INSERT INTO saas_subscriptions (workspace_id, plan_code, status, period_start, period_end)
       VALUES ($1, 'team', 'active', $2, $3),
              ($4, 'team', 'past_due', $2, $3)`,
      [workspaceA.rows[0].id, periodStart, periodEnd, workspaceB.rows[0].id],
    );

    const prompts = [
      'Summarise the churn signals for our enterprise cohort and list the three weakest segments.',
      'Draft a release note for a change that removes the legacy export endpoint.',
      'Compare our current evaluation harness against the baseline and flag any regression risk.',
      'Rewrite this support reply so it explains the migration without jargon.',
    ];

    for (const [index, prompt] of prompts.entries()) {
      const run = await client.query<{ id: string }>(
        `INSERT INTO saas_runs
           (workspace_id, member_id, model, prompt, status, output, input_tokens, output_tokens, cost_micros, latency_ms)
         VALUES ($1, $2, 'cassini-core', $3, 'succeeded', $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          workspaceA.rows[0].id,
          memberA.rows[0].id,
          prompt,
          'Extractive summary (deterministic test adapter):\nSeeded run for the acceptance pass.',
          40 + index * 7,
          22 + index * 5,
          1800 + index * 400,
          126 + index,
        ],
      );
      await client.query(
        `INSERT INTO saas_usage_records (workspace_id, run_id, period, tokens, cost_micros)
         VALUES ($1, $2, $3, $4, $5)`,
        [workspaceA.rows[0].id, run.rows[0].id, period, 62 + index * 12, 1800 + index * 400],
      );
    }

    await client.query(
      `INSERT INTO saas_runs (workspace_id, member_id, model, prompt, status)
       VALUES ($1, $2, 'cassini-core', $3, 'rejected')`,
      [
        workspaceB.rows[0].id,
        memberB.rows[0].id,
        'This workspace is past due and is kept on the free allowance only.',
      ],
    );

    for (const [key, value] of Object.entries(SETTINGS)) {
      await client.query(
        `INSERT INTO saas_site_settings (key, value) VALUES ($1,$2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value],
      );
    }

    process.stdout.write(
      `seeded ai-saas scenario (workspaces ${workspaceA.rows[0].id}, ${workspaceB.rows[0].id})\n`,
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
