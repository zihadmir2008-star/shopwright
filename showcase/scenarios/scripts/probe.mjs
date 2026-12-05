import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/**
 * Probes a scenario endpoint and prints the status, the content marker and the
 * first server error, so a failing check can be diagnosed without guessing.
 *
 *   node scripts/probe.mjs <base> <method> <route> [cookie] [jsonBody]
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { Client } = require(path.join(HERE, '..', 'node_modules', 'pg'));

const [base, method, route, cookie, body] = process.argv.slice(2);

const response = await fetch(`${base}${route}`, {
  method: method || 'GET',
  headers: {
    ...(cookie ? { cookie } : {}),
    ...(body ? { 'content-type': 'application/json' } : {}),
  },
  ...(body ? { body } : {}),
  redirect: 'manual',
});

const text = await response.text();
process.stdout.write(`status ${response.status}\n`);
if (response.headers.get('set-cookie')) {
  process.stdout.write(`set-cookie ${response.headers.get('set-cookie').split(';')[0]}\n`);
}
process.stdout.write(`body[0..600]:\n${text.slice(0, 600)}\n`);

// Surface the most recent server-side error, if the database refused something.
const dbName = process.env.PROBE_DB;
if (dbName) {
  const client = new Client({
    connectionString: `postgresql://postgres:postgres@127.0.0.1:55440/${dbName}`,
  });
  await client.connect();
  const log = await client.query(
    `SELECT message FROM postgres_log
     ORDER BY log_time DESC LIMIT 1`,
  ).catch(() => ({ rows: [] }));
  if (log.rows.length) process.stdout.write(`db log: ${log.rows[0].message}\n`);
  await client.end();
}
