import path from 'node:path';
import { createRequire } from 'node:module';

/**
 * Waits until PostgreSQL answers a query, not merely until it accepts a socket.
 *
 * The workflow's first version waited with a TCP connect:
 *
 *     node -e "require('net').connect(55432,'127.0.0.1')…"
 *
 * That is not a readiness check. PostgreSQL binds its port and then initialises and
 * starts the cluster, so the socket connects while the server is still booting and
 * the first real query fails with
 *
 *     the database system is starting up
 *
 * The symptom is misleading: it appears inside `npm run db:migrate`, so it reads as a
 * broken migration rather than a database that was not ready yet. The fix is to ask
 * the server a question and wait for the answer.
 *
 *   node tools/wait-for-postgres.mjs <port> [workspace-directory]
 *
 * The `pg` client is resolved from the workspace being waited on, because the port
 * alone does not say which installation to use.
 */

const port = Number(process.argv[2] ?? 5432);
const workspace = path.resolve(process.argv[3] ?? process.cwd());
const timeoutMs = Number(process.env.WAIT_FOR_PG_TIMEOUT_MS ?? 120_000);
const intervalMs = 500;

let pg;
try {
  const requireFromWorkspace = createRequire(path.join(workspace, 'package.json'));
  pg = requireFromWorkspace('pg');
} catch (error) {
  process.stderr.write(`cannot load the pg client from ${workspace}: ${error.message}\n`);
  process.exit(1);
}

const clientOptions = {
  host: '127.0.0.1',
  port,
  user: process.env.PGUSER ?? 'postgres',
  password: process.env.PGPASSWORD ?? 'postgres',
  database: 'postgres',
  connectionTimeoutMillis: 2_000,
};

const deadline = Date.now() + timeoutMs;
let attempt = 0;

for (;;) {
  attempt += 1;
  // A pg.Client cannot be reused after a failed connect — it reports
  // "Client has already been connected" instead of the real error and never
  // recovers. Each attempt gets a fresh client so the loop reports the truth.
  const client = new pg.Client(clientOptions);
  try {
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    process.stdout.write(`PostgreSQL is ready on 127.0.0.1:${port} (attempt ${attempt})\n`);
    process.exit(0);
  } catch (error) {
    await client.end().catch(() => undefined);

    const code = error?.code ?? error?.message ?? 'unknown error';
    if (Date.now() >= deadline) {
      process.stderr.write(`PostgreSQL was still not ready after ${timeoutMs} ms: ${code}\n`);
      process.exit(1);
    }
    if (attempt === 1 || attempt % 10 === 0) {
      process.stdout.write(`waiting for PostgreSQL on ${port}… (${code})\n`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
