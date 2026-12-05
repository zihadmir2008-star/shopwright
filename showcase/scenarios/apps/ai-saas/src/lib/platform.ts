import { z } from 'zod';
import { query, queryOne, withDb } from '@/db';
import { AI_ADAPTER_LABEL, complete, estimateInputTokens } from './ai-adapter';

/**
 * The AI SaaS platform layer: plans, entitlements, runs, metering and usage.
 *
 * Three rules are enforced here rather than in the interface:
 *   1. The quota is checked *before* the adapter is called.
 *   2. Metering is computed server-side from what the adapter actually did.
 *   3. A workspace whose subscription is past due or cancelled falls back to
 *      the free allowance — a failed payment never silently grants paid
 *      entitlements.
 */

export const runInputSchema = z.object({
  model: z.string().trim().min(1).max(60),
  prompt: z.string().trim().min(8, 'Ask for a little more detail.').max(4000),
});

export type Plan = {
  id: string;
  code: string;
  name: string;
  price_cents: number;
  included_tokens: number;
  description: string;
};

export type Run = {
  id: string;
  workspace_id: string;
  member_id: string | null;
  model: string;
  prompt: string;
  status: 'succeeded' | 'failed' | 'rejected';
  output: string | null;
  input_tokens: number;
  output_tokens: number;
  cost_micros: number;
  latency_ms: number;
  created_at: string;
};

export type Entitlement = {
  planCode: string;
  planName: string;
  subscriptionStatus: string;
  includedTokens: number;
  usedTokens: number;
  remainingTokens: number;
};

export type RunResult =
  | { ok: true; run: Run; entitlement: Entitlement }
  | { ok: false; error: string; code: 'quota_exceeded' | 'validation_failed'; entitlement?: Entitlement };

export function currentPeriod(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export async function listPlans(): Promise<Plan[]> {
  return query<Plan>(
    'saas_anon',
    `SELECT id, code, name, price_cents, included_tokens, description
     FROM saas_plans ORDER BY sort_order ASC, price_cents ASC`,
  );
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await query<{ key: string; value: string }>(
    'saas_anon',
    'SELECT key, value FROM saas_site_settings',
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

/**
 * Resolves what the member's workspace is actually entitled to right now.
 * The plan is chosen by subscription status, never by the plan code alone.
 */
export async function resolveEntitlement(memberId: string): Promise<Entitlement> {
  const row = await queryOne<{
    plan_code: string;
    plan_name: string;
    subscription_status: string;
    included_tokens: number;
    used_tokens: string;
  }>(
    'saas_member',
    `SELECT p.code AS plan_code,
            p.name AS plan_name,
            w.subscription_status,
            p.included_tokens,
            COALESCE(SUM(u.tokens), 0)::text AS used_tokens
     FROM saas_workspaces w
     JOIN saas_plans p
       ON p.code = CASE WHEN w.subscription_status IN ('trialing', 'active')
                        THEN w.plan_code ELSE 'free' END
     LEFT JOIN saas_usage_records u
       ON u.workspace_id = w.id AND u.period = $1
     WHERE w.id = app.current_workspace_id()
     GROUP BY p.code, p.name, w.subscription_status, p.included_tokens`,
    [currentPeriod()],
    { userId: memberId, appRole: 'saas_member' },
  );

  const usedTokens = Number(row?.used_tokens ?? 0);
  const includedTokens = row?.included_tokens ?? 0;

  return {
    planCode: row?.plan_code ?? 'free',
    planName: row?.plan_name ?? 'Free',
    subscriptionStatus: row?.subscription_status ?? 'unknown',
    includedTokens,
    usedTokens,
    remainingTokens: Math.max(0, includedTokens - usedTokens),
  };
}

/**
 * Creates a run.
 *
 * The quota is read and checked first; only then is the adapter called. A run
 * that is refused because of quota is recorded with status `rejected` and
 * produces no usage record, because nothing was metered.
 */
export async function createRun(input: {
  memberId: string;
  model: string;
  prompt: string;
}): Promise<RunResult> {
  const parsed = runInputSchema.safeParse({ model: input.model, prompt: input.prompt });
  if (!parsed.success) {
    return { ok: false, code: 'validation_failed', error: 'That request is not valid.' };
  }

  return withDb(
    'saas_member',
    async (client) => {
      const entitlementRow = await client.query<{
        plan_code: string;
        plan_name: string;
        subscription_status: string;
        included_tokens: number;
        used_tokens: string;
      }>(
        `SELECT p.code AS plan_code,
                p.name AS plan_name,
                w.subscription_status,
                p.included_tokens,
                COALESCE(SUM(u.tokens), 0)::text AS used_tokens
         FROM saas_workspaces w
         JOIN saas_plans p
           ON p.code = CASE WHEN w.subscription_status IN ('trialing', 'active')
                            THEN w.plan_code ELSE 'free' END
         LEFT JOIN saas_usage_records u
           ON u.workspace_id = w.id AND u.period = $1
         WHERE w.id = app.current_workspace_id()
         GROUP BY p.code, p.name, w.subscription_status, p.included_tokens`,
        [currentPeriod()],
      );

      const row = entitlementRow.rows[0];
      const usedTokens = Number(row?.used_tokens ?? 0);
      const includedTokens = row?.included_tokens ?? 0;
      const entitlement: Entitlement = {
        planCode: row?.plan_code ?? 'free',
        planName: row?.plan_name ?? 'Free',
        subscriptionStatus: row?.subscription_status ?? 'unknown',
        includedTokens,
        usedTokens,
        remainingTokens: Math.max(0, includedTokens - usedTokens),
      };

      // Headroom for the response as well as the prompt.
      const projected = estimateInputTokens(parsed.data.prompt) * 2;

      if (usedTokens + projected > includedTokens) {
        const rejected = await client.query<Run>(
          `INSERT INTO saas_runs
             (workspace_id, member_id, model, prompt, status)
           VALUES (app.current_workspace_id(), $1, $2, $3, 'rejected')
           RETURNING id, workspace_id, member_id, model, prompt, status, output,
                     input_tokens, output_tokens, cost_micros, latency_ms, created_at`,
          [input.memberId, parsed.data.model, parsed.data.prompt],
        );
        return {
          ok: false,
          code: 'quota_exceeded',
          error: `This run needs about ${projected} tokens and only ${entitlement.remainingTokens} remain on the ${entitlement.planName} allowance.`,
          entitlement,
          ...(rejected.rows[0] ? {} : {}),
        };
      }

      const completion = complete(parsed.data.model, parsed.data.prompt);

      const runResult = await client.query<Run>(
        `INSERT INTO saas_runs
           (workspace_id, member_id, model, prompt, status, output,
            input_tokens, output_tokens, cost_micros, latency_ms)
         VALUES (app.current_workspace_id(), $1, $2, $3, 'succeeded', $4, $5, $6, $7, $8)
         RETURNING id, workspace_id, member_id, model, prompt, status, output,
                   input_tokens, output_tokens, cost_micros, latency_ms, created_at`,
        [
          input.memberId,
          parsed.data.model,
          parsed.data.prompt,
          completion.output,
          completion.inputTokens,
          completion.outputTokens,
          completion.costMicros,
          completion.latencyMs,
        ],
      );

      const run = runResult.rows[0];

      await client.query(
        `INSERT INTO saas_usage_records (workspace_id, run_id, period, tokens, cost_micros)
         VALUES (app.current_workspace_id(), $1, $2, $3, $4)`,
        [
          run.id,
          currentPeriod(),
          completion.inputTokens + completion.outputTokens,
          completion.costMicros,
        ],
      );

      return { ok: true, run, entitlement };
    },
    { userId: input.memberId, appRole: 'saas_member' },
  );
}

export async function listRuns(memberId: string, limit = 25): Promise<Run[]> {
  return query<Run>(
    'saas_member',
    `SELECT id, workspace_id, member_id, model, prompt, status, output,
            input_tokens, output_tokens, cost_micros, latency_ms, created_at
     FROM saas_runs
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit],
    { userId: memberId, appRole: 'saas_member' },
  );
}

export async function getRun(memberId: string, runId: string): Promise<Run | null> {
  return queryOne<Run>(
    'saas_member',
    `SELECT id, workspace_id, member_id, model, prompt, status, output,
            input_tokens, output_tokens, cost_micros, latency_ms, created_at
     FROM saas_runs WHERE id = $1`,
    [runId],
    { userId: memberId, appRole: 'saas_member' },
  );
}

export type UsageRow = {
  id: string;
  workspace_id: string;
  run_id: string | null;
  period: string;
  tokens: number;
  cost_micros: number;
  created_at: string;
};

export async function listUsage(memberId: string): Promise<UsageRow[]> {
  return query<UsageRow>(
    'saas_member',
    `SELECT id, workspace_id, run_id, period, tokens, cost_micros, created_at
     FROM saas_usage_records
     ORDER BY created_at DESC LIMIT 200`,
    [],
    { userId: memberId, appRole: 'saas_member' },
  );
}

/* -- operator surface ------------------------------------------------------ */

export async function listWorkspaces(): Promise<
  { id: string; slug: string; name: string; plan_code: string; subscription_status: string }[]
> {
  return query(
    'saas_admin',
    `SELECT id, slug, name, plan_code, subscription_status
     FROM saas_workspaces ORDER BY created_at ASC`,
    [],
    { appRole: 'saas_admin' },
  );
}

export async function listAllRuns(): Promise<Run[]> {
  return query<Run>(
    'saas_admin',
    `SELECT id, workspace_id, member_id, model, prompt, status, output,
            input_tokens, output_tokens, cost_micros, latency_ms, created_at
     FROM saas_runs ORDER BY created_at DESC LIMIT 50`,
    [],
    { appRole: 'saas_admin' },
  );
}

export { AI_ADAPTER_LABEL };
