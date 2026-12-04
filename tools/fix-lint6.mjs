import fs from 'node:fs';
import path from 'node:path';

const APP =
  'D:/Organized/01_Coding_Projects/Skills Dev/E-commerce Web Build Skill/universal-premium-web-architect-release/showcase/footwear-store/src';

const results = [];

function patch(rel, from, to, label) {
  const file = path.join(APP, rel);
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(from)) {
    results.push({ label, status: 'NOT FOUND' });
    return;
  }
  const n = before.split(from).length - 1;
  fs.writeFileSync(file, before.split(from).join(to), 'utf8');
  results.push({ label, status: `applied (${n})` });
}

/* Duplicate props added twice by the previous pass. */
for (const rel of [
  'app/(storefront)/collection/[slug]/page.tsx',
  'app/(storefront)/search/page.tsx',
]) {
  patch(
    rel,
    '        page={page}\n        pages={pages}\n        page={page}\n        pages={pages}\n',
    '        page={page}\n        pages={pages}\n',
    `remove duplicate Pagination props in ${rel}`,
  );
  patch(
    rel,
    '        page={page}\n        pages={pages}\n        page={page}\n        pages={pages}',
    '        page={page}\n        pages={pages}',
    `remove duplicate Pagination props (no trailing newline) in ${rel}`,
  );
}

/* Unused imports and variables. */
patch(
  'app/actions/admin.ts',
  "import { query, queryOne, withDb } from '@/db/client';",
  "import { query, withDb } from '@/db/client';",
  'admin actions drop the unused queryOne import',
);

patch(
  'app/actions/cart.ts',
  "import { CartError, addToCart, getCart, removeCartItem, updateCartItem } from '@/lib/cart';",
  "import { CartError, addToCart, removeCartItem, updateCartItem } from '@/lib/cart';",
  'cart actions drop the unused getCart import',
);

patch(
  'app/admin/content/page.tsx',
  "import { saveCmsPageAction } from '@/app/actions/admin';\n",
  '',
  'admin content drops the unused action import',
);

patch(
  'app/admin/content/page.tsx',
  '  const first = pages[0];\n',
  '',
  'admin content drops the unused first variable',
);

patch(
  'app/admin/coupons/page.tsx',
  "import { saveCouponAction, toggleCouponStatusAction } from '@/app/actions/admin';",
  "import { toggleCouponStatusAction } from '@/app/actions/admin';",
  'admin coupons drops the unused action import',
);

patch(
  'app/admin/customers/page.tsx',
  "import Link from 'next/link';\n",
  '',
  'admin customers drops the unused Link import',
);

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(16)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} applied\n`);
