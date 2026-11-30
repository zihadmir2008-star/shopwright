import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const results = [];

function patch(rel, from, to, label) {
  const file = path.join(ROOT, rel);
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(from)) {
    results.push({ label, status: 'NOT FOUND' });
    return;
  }
  const n = before.split(from).length - 1;
  fs.writeFileSync(file, before.split(from).join(to), 'utf8');
  results.push({ label, status: `applied (${n})` });
}

/* -------- remaining stale inventory table names -------- */

patch(
  'references/ecommerce-blueprint.md',
  'from public.inventory_levels',
  'from public.inventory',
  'D1: stock query uses canonical name',
);

patch(
  'references/ecommerce-blueprint.md',
  'update public.inventory_levels',
  'update public.inventory',
  'D1: stock update uses canonical name',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`products`, `inventory_levels` (low stock)',
  '`products`, `inventory` (low stock)',
  'D1: dashboard key tables',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`inventory_levels`, `collections`, `collection_items`, `media`.',
  '`inventory`, `collections`, `collection_products`.',
  'D1: catalogue module key tables',
);

patch(
  'references/admin-dashboard-blueprint.md',
  '`inventory_levels` (for restock).',
  '`inventory` (for restock).',
  'D1: orders module key tables',
);

/* -------- route every worked example from SKILL.md -------- */

patch(
  'SKILL.md',
  `| \`templates/env.example.template\` | Step 1 | A sanitised \`.env.example\` with no real values |`,
  `| \`templates/env.example.template\` | Step 1 | A sanitised \`.env.example\` with no real values |

Worked examples — read the one closest to the request when you want to see the
*shape* of a finished artefact, never its content:

| Example | Read it when |
|---|---|
| \`examples/shoe-ecommerce-example.md\` | The request sells physical products with sizes and variants |
| \`examples/saas-platform-example.md\` | The request is a SaaS product or an AI application |
| \`examples/restaurant-website-example.md\` | The request is a restaurant, café or hospitality venue |
| \`examples/marketplace-example.md\` | The request involves more than one seller |`,
  'D8b: route all four worked examples',
);

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(18)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} patches applied\n`);
if (bad.length) process.exit(1);
