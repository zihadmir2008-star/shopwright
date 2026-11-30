/**
 * Starts a local PostgreSQL instance for development.
 *
 * The binary is provided by the `embedded-postgres` package — nothing is
 * installed system-wide and no container runtime is required. The data
 * directory lives in `.pgdata/` inside the project and is git-ignored.
 *
 *   npm run db:start
 */
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PGPORT ?? 55432);
const DATA_DIR = path.join(process.cwd(), '.pgdata');

const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
  onLog: () => undefined,
  onError: (e) => process.stderr.write(`${e}\n`),
});

// initdb refuses a non-empty directory, so only initialise a brand-new cluster.
if (fs.existsSync(path.join(DATA_DIR, 'PG_VERSION'))) {
  process.stdout.write('existing cluster found — starting it\n');
} else {
  await pg.initialise();
}
await pg.start();
process.stdout.write(`PostgreSQL is running on 127.0.0.1:${PORT}\n`);
process.stdout.write(`DATABASE_URL=postgresql://app_runtime:local_dev_only@127.0.0.1:${PORT}/footwear\n`);
process.stdout.write(`MIGRATION_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${PORT}/footwear\n`);
process.stdout.write('Press Ctrl+C to stop.\n');

const shutdown = async () => {
  await pg.stop().catch(() => undefined);
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
setInterval(() => undefined, 1 << 30);
