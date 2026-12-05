import { Client } from 'pg';

/**
 * Diagnostic: print the privileges and policies that actually exist in a
 * scenario database. Used while fixing the acceptance run; harmless to keep.
 */

const url =
  process.argv[2] ?? 'postgresql://postgres:postgres@127.0.0.1:55440/sc_portfolio';

const client = new Client({ connectionString: url });
await client.connect();

const tables = await client.query(
  `SELECT table_name FROM information_schema.tables
   WHERE table_schema = 'public' ORDER BY table_name`,
);

console.log('tables:', tables.rows.map((row) => row.table_name).join(', '));

for (const { table_name } of tables.rows) {
  const grants = await client.query(
    `SELECT grantee, string_agg(privilege_type, ',' ORDER BY privilege_type) AS privileges
     FROM information_schema.role_table_grants
     WHERE table_name = $1 AND grantee LIKE 'pf_%'
     GROUP BY grantee ORDER BY grantee`,
    [table_name],
  );
  const policies = await client.query(
    `SELECT policyname, cmd, roles::text FROM pg_policies
     WHERE tablename = $1 ORDER BY policyname`,
    [table_name],
  );
  console.log(`\n${table_name}`);
  console.log('  grants :', grants.rows.map((r) => `${r.grantee}=${r.privileges}`).join('  ') || '(none)');
  console.log('  policies:', policies.rows.map((r) => `${r.policyname}[${r.cmd}]->${r.roles}`).join('  ') || '(none)');
}

await client.end();
