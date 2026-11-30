import { Pool, type PoolClient, type QueryResultRow } from 'pg';

/**
 * Every database call in this application runs inside `withDb`, which:
 *   1. opens a transaction,
 *   2. SET LOCAL ROLE into one of the scoped roles,
 *   3. publishes the session context (user id, cart session key),
 *   4. runs the caller's work,
 *   5. commits or rolls back.
 *
 * The app connects as `app_runtime`, a NOINHERIT / NOBYPASSRLS role that holds
 * no table privilege of its own. Every read and write is therefore evaluated
 * against the RLS policies of the scoped role — hiding a button in the UI is
 * never the thing that protects a row.
 */

export const DB_ROLES = [
  'app_anon',
  'app_guest',
  'app_customer',
  'app_staff_support',
  'app_staff_order',
  'app_staff_product',
  'app_staff_content',
  'app_staff_admin',
  'app_staff_owner',
  'app_service',
] as const;

export type DbRole = (typeof DB_ROLES)[number];

export type DbContext = {
  userId?: string | null;
  cartSessionKey?: string | null;
  /**
   * The *application* role code (owner, super_admin, admin, product_manager,
   * order_manager, content_editor, support_staff, customer).
   *
   * This is deliberately NOT the same string as the Postgres role name. The
   * Postgres role decides which RLS policies are in force; the application
   * role code is what the permission matrix in the `roles` table is keyed on.
   */
  appRole?: string | null;
};

const globalForDb = globalThis as unknown as { __cairnPool?: Pool };

export const pool: Pool =
  globalForDb.__cairnPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      'postgresql://app_runtime:local_dev_only@127.0.0.1:55432/footwear',
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.__cairnPool = pool;

function assertRole(role: string): asserts role is DbRole {
  if (!DB_ROLES.includes(role as DbRole)) {
    throw new Error(`Refusing to SET ROLE to unknown role: ${role}`);
  }
}

/** Run `fn` with a client bound to `role`, inside a transaction with RLS context. */
export async function withDb<T>(
  role: DbRole,
  fn: (client: PoolClient) => Promise<T>,
  ctx: DbContext = {},
): Promise<T> {
  assertRole(role);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL ROLE ${role}`);
    await client.query(`SELECT set_config('app.current_role', $1, true)`, [
      ctx.appRole ?? role,
    ]);
    if (ctx.userId) {
      await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [ctx.userId]);
    }
    if (ctx.cartSessionKey) {
      await client.query(`SELECT set_config('app.cart_session_key', $1, true)`, [
        ctx.cartSessionKey,
      ]);
    }

    const result = await fn(client);

    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Convenience wrapper returning rows. */
export async function query<T extends QueryResultRow>(
  role: DbRole,
  text: string,
  values: unknown[] = [],
  ctx: DbContext = {},
): Promise<T[]> {
  return withDb(role, async (client) => (await client.query<T>(text, values)).rows, ctx);
}

/** Convenience wrapper returning the first row, or null. */
export async function queryOne<T extends QueryResultRow>(
  role: DbRole,
  text: string,
  values: unknown[] = [],
  ctx: DbContext = {},
): Promise<T | null> {
  const rows = await query<T>(role, text, values, ctx);
  return rows[0] ?? null;
}
