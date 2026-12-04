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

patch(
  'app/(storefront)/shop/page.tsx',
  "import type { Metadata } from 'next';",
  "import type { Metadata } from 'next';\nimport Link from 'next/link';",
  'import Link in shop/page.tsx',
);

/* Unused destructured props in the toolbar. */
patch(
  'components/product-listing.tsx',
  `export function ListingToolbar({
  basePath,
  params,
  total,
  pages,
  page,
}: {
  basePath: string;
  params: ListingParams;
  total: number;
  pages: number;
  page: number;
}) {`,
  `export function ListingToolbar({
  basePath,
  params,
  total,
}: {
  basePath: string;
  params: ListingParams;
  total: number;
}) {`,
  'ListingToolbar drops unused props',
);

for (const rel of [
  'app/(storefront)/shop/page.tsx',
  'app/(storefront)/search/page.tsx',
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
]) {
  patch(rel, ' pages={pages}\n          page={page}\n', '\n', `drop toolbar props in ${rel}`);
  patch(rel, ' pages={pages}\n        page={page}\n', '\n', `drop toolbar props (alt indent) in ${rel}`);
}

/* Unused imports and variables. */
patch(
  'app/api/coupon/route.ts',
  'const { coupon, discount } = await evaluateCoupon(raw || null, 1);',
  'const { coupon } = await evaluateCoupon(raw || null, 1);',
  'coupon route drops the unused discount',
);

patch(
  'components/auth-shell.tsx',
  "import { useActionState } from 'react';\n",
  '',
  'auth-shell drops the unused useActionState import',
);

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(16)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} applied\n`);
