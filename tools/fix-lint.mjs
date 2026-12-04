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

/* 1. Breadcrumb "Home" links must use next/link. */
const breadcrumbOld = `            <a href="/" className="text-ink-muted hover:text-accent">
              Home
            </a>`;
const breadcrumbNew = `            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>`;

for (const rel of [
  'app/(storefront)/shop/page.tsx',
  'app/(storefront)/search/page.tsx',
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
]) {
  patch(rel, breadcrumbOld, breadcrumbNew, `next/link in ${rel}`);
}

/* 2. The unused reduced-motion hook sets state inside an effect. */
patch(
  'components/product-card.tsx',
  `
/** Used by the client cards to know whether the browser prefers reduced motion. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}
`,
  '',
  'remove the unused reduced-motion hook',
);

patch(
  'components/product-card.tsx',
  "import { useEffect, useState } from 'react';",
  "import { useState } from 'react';",
  'drop the now-unused useEffect import',
);

/* 3. Unused constant in the seed. */
patch('db/seed.ts', "const KIDS_SIZES = ['2', '3', '4', '5', '6'];\n", '', 'remove unused KIDS_SIZES');

/* 4. getFacets() does not use its parameter. */
patch(
  'lib/catalog.ts',
  'export async function getFacets(params: ProductQuery = {}): Promise<Facets> {',
  'export async function getFacets(): Promise<Facets> {',
  'getFacets takes no unused parameter',
);

for (const rel of [
  'app/(storefront)/shop/page.tsx',
  'app/(storefront)/search/page.tsx',
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
]) {
  patch(rel, 'getFacets(params)', 'getFacets()', `update getFacets() call in ${rel}`);
}

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(16)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} applied\n`);
if (bad.length) process.exit(1);
