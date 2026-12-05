import { Pool, type PoolClient, type QueryResultRow } from 'pg';

/**
 * Shared Postgres access layer for the scenario acceptance workspaces.
 *
 * Every database call runs inside `withDb`, which:
 *   1. opens a transaction,
 *   2. SET LOCAL ROLE into one of the scoped roles of *this* scenario app,
 *   3. publishes the session context (user id, session key),
 *   4. runs the caller's work,
 *   5. commits or rolls back.
 *
 * The application connects as `app_runtime`, a NOINHERIT / NOBYPASSRLS role that
 * holds no table privilege of its own, so every read and write is evaluated
 * against the RLS policies of the scoped role. A hidden button is never what
 * protects a row.
 */

export type DbContext = {
  /** The authenticated human, as the row id the app uses for `app.current_user_id`. */
  userId?: string | null;
  /** A stable anonymous key (cart session, reservation lookup, …). */
  sessionKey?: string | null;
  /** The application-level role code, used by the permission matrix. */
  appRole?: string | null;
};

export type Db = {
  pool: Pool;
  withDb<T>(
    role: string,
    fn: (client: PoolClient) => Promise<T>,
    ctx?: DbContext,
  ): Promise<T>;
  query<T extends QueryResultRow>(
    role: string,
    text: string,
    values?: unknown[],
    ctx?: DbContext,
  ): Promise<T[]>;
  queryOne<T extends QueryResultRow>(
    role: string,
    text: string,
    values?: unknown[],
    ctx?: DbContext,
  ): Promise<T | null>;
};

export type CreateDbOptions = {
  /** Connection string for the least-privileged application role. */
  connectionString: string;
  /**
   * The Postgres roles this application is allowed to assume. Each scenario app
   * owns a distinct role namespace (`saas_anon`, `rest_anon`, …) because roles
   * are cluster-wide in Postgres and five workspaces share one cluster.
   */
  allowedRoles: readonly string[];
  /** Connection pool size. */
  max?: number;
};

export function createDb(options: CreateDbOptions): Db {
  const allowed = new Set(options.allowedRoles);

  const pool = new Pool({
    connectionString: options.connectionString,
    max: options.max ?? 8,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  function assertRole(role: string): void {
    if (!allowed.has(role)) {
      throw new Error(`Refusing to SET ROLE to a role this app does not own: ${role}`);
    }
  }

  async function withDb<T>(
    role: string,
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
      if (ctx.sessionKey) {
        await client.query(`SELECT set_config('app.session_key', $1, true)`, [ctx.sessionKey]);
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

  async function query<T extends QueryResultRow>(
    role: string,
    text: string,
    values: unknown[] = [],
    ctx: DbContext = {},
  ): Promise<T[]> {
    return withDb(role, async (client) => (await client.query<T>(text, values)).rows, ctx);
  }

  async function queryOne<T extends QueryResultRow>(
    role: string,
    text: string,
    values: unknown[] = [],
    ctx: DbContext = {},
  ): Promise<T | null> {
    const rows = await query<T>(role, text, values, ctx);
    return rows[0] ?? null;
  }

  return { pool, withDb, query, queryOne };
}
