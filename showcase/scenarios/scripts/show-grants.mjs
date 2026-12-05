import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/**
 * Prints the table privileges each role actually holds, and flags the tables a
 * role cannot reach at all.
 *
 *   node scripts/show-grants.mjs <database> <role> [<role> …]
 *
 * A "permission denied for table x" in the server log is a privilege problem,
 * not a policy problem, and this is the fastest way to tell the two apart.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { Client } = require(path.join(HERE, '..', 'node_modules', 'pg'));

const [database, ...roles] = process.argv.slice(2);
if (!database || roles.length === 0) {
  process.stderr.write('usage: show-grants.mjs <database> <role> [<role> …]\n');
  process.exit(1);
}

const client = new Client({
  connectionString: `postgresql://postgres:postgres@127.0.0.1:55440/${database}`,
});
await client.connect();

try {
  const tables = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY table_name`,
  );

  for (const role of roles) {
    const grants = await client.query(
      `SELECT table_name, string_agg(privilege_type, ',' ORDER BY privilege_type) AS privs
       FROM information_schema.role_table_grants
       WHERE grantee = $1 GROUP BY table_name`,
      [role],
    );
    const byTable = new Map(grants.rows.map((row) => [row.table_name, row.privs]));

    process.stdout.write(`\n=== ${role} on ${database} ===\n`);
    for (const { table_name: name } of tables.rows) {
      const privs = byTable.get(name);
      process.stdout.write(
        `  ${privs ? 'ok  ' : 'NONE'}  ${name}${privs ? `: ${privs}` : ' — no privilege at all'}\n`,
      );
    }
  }
} finally {
  await client.end();
}
