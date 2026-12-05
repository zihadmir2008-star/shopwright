import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

/**
 * Migration runner for the scenario acceptance workspaces.
 *
 * Applies every `*.sql` file in `migrationsDir` exactly once, in filename order,
 * inside a transaction, and records it in `schema_migrations`.
 *
 * Migrations run as the admin (superuser) connection because they create roles
 * and enable RLS — the application role is not allowed to do that.
 */

export type MigrateOptions = {
  /** Superuser connection string pointing at the target database. */
  adminUrl: string;
  /** Directory holding the ordered `*.sql` migration files. */
  migrationsDir: string;
};

async function ensureDatabase(adminUrl: string): Promise<string> {
  const target = new URL(adminUrl);
  const dbName = decodeURIComponent(target.pathname.replace(/^\//, ''));
  if (!dbName) throw new Error(`Cannot derive a database name from ${adminUrl}`);

  const adminUrlForPostgres = new URL(adminUrl);
  adminUrlForPostgres.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrlForPostgres.toString() });
  await admin.connect();
  try {
    const exists = await admin.query('select 1 from pg_database where datname = $1', [dbName]);
    if (!exists.rowCount) {
      await admin.query(`CREATE DATABASE "${dbName}"`);
      process.stdout.write(`created database ${dbName}\n`);
    }
  } finally {
    await admin.end();
  }
  return dbName;
}

export async function migrate(options: MigrateOptions): Promise<string[]> {
  await ensureDatabase(options.adminUrl);

  const client = new Client({ connectionString: options.adminUrl });
  await client.connect();
  const applied: string[] = [];

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    const files = fs
      .readdirSync(options.migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const already = await client.query('select 1 from schema_migrations where name = $1', [file]);
      if (already.rowCount) continue;

      const sql = fs.readFileSync(path.join(options.migrationsDir, file), 'utf8');
      process.stdout.write(`applying ${file}\n`);
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        applied.push(file);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await client.end();
  }

  return applied;
}

/**
 * Runs `fn` on a superuser connection, outside any application role.
 *
 * Used for seeding synthetic fixtures. Seeds never serve application traffic,
 * and the application role still cannot bypass RLS at runtime.
 */
export async function withAdmin<T>(
  adminUrl: string,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
