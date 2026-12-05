import fs from 'node:fs';

/**
 * Moves the "Helper functions" block of a migration file to sit directly after
 * the table definitions and before the row level security policies.
 *
 * PostgreSQL validates a SQL function body when it is created, so a policy that
 * calls `app.current_seller_id()` cannot be created before that function
 * exists — and the function cannot exist before the table it reads.
 */
const file = process.argv[2];
if (!file) {
  process.stderr.write('usage: move-helpers.mjs <migration.sql>\n');
  process.exit(1);
}

const lines = fs.readFileSync(file, 'utf8').split('\n');

const indexOf = (needle) => lines.findIndex((line) => line.trim() === needle);
const dashes = (label) => {
  const at = indexOf(`-- ${label}`);
  return at === -1 ? -1 : at - 1;
};

const rlsAt = dashes('Row level security');
const helpersAt = dashes('Helper functions');
const grantsAt = dashes('Grants');

if (rlsAt === -1 || helpersAt === -1 || grantsAt === -1) {
  process.stderr.write('could not locate the sections to move\n');
  process.exit(1);
}

const block = lines.slice(helpersAt, grantsAt);
const rest = [...lines.slice(0, helpersAt), ...lines.slice(grantsAt)];

const restRlsAt = rest.findIndex((line) => line.trim() === '-- Row level security') - 1;
const moved = [...rest.slice(0, restRlsAt), ...block, ...rest.slice(restRlsAt)];

fs.writeFileSync(file, moved.join('\n'), 'utf8');
process.stdout.write(`moved ${block.length} line(s) of helper functions above the policies\n`);
