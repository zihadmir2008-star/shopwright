import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from 'pg';

/**
 * Applies the SQL files in ./migrations in filename order, exactly once each,
 * inside a transaction, and records them in schema_migrations.
 *
 * Migrations run as the migration role (a superuser) because they create roles
 * and enable RLS — the application role cannot do that.
 */

const MIGRATIONS_DIR = path.join(process.cwd(), 'src', 'db', 'migrations');

const ADMIN_URL =
  process.env.MIGRATION_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgresql://postgres:postgres@127.0.0.1:55432/footwear';

async function ensureDatabase() {
  const target = new URL(ADMIN_URL);
  const dbName = target.pathname.replace(/^\//, '');
  const adminUrl = new URL(ADMIN_URL);
  adminUrl.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrl.toString() });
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
}

export async function migrate(): Promise<string[]> {
  await ensureDatabase();

  const client = new Client({ connectionString: ADMIN_URL });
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
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const already = await client.query('select 1 from schema_migrations where name = $1', [
        file,
      ]);
      if (already.rowCount) continue;

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate()
    .then((applied) => {
      process.stdout.write(
        applied.length ? `applied: ${applied.join(', ')}\n` : 'database already up to date\n',
      );
      process.exit(0);
    })
    .catch((error) => {
      process.stderr.write(`migration failed: ${error instanceof Error ? error.message : error}\n`);
      process.exit(1);
    });
}
