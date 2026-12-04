import fs from 'node:fs';
import path from 'node:path';

const APP =
  'D:/Organized/01_Coding_Projects/Skills Dev/E-commerce Web Build Skill/universal-premium-web-architect-release/showcase/footwear-store/src';

const files = [
  'app/(storefront)/shop/page.tsx',
  'app/(storefront)/search/page.tsx',
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
];

let changed = 0;
for (const rel of files) {
  const file = path.join(APP, rel);
  const before = fs.readFileSync(file, 'utf8');
  // Remove the toolbar props that ListingToolbar no longer accepts, whatever
  // line they happen to sit on.
  const after = before
    .replace(/\s*pages=\{pages\}\s*page=\{page\}/g, '')
    .replace(/\s*page=\{page\}\s*pages=\{pages\}/g, '')
    .replace(/,\s*pages=\{pages\}/g, '')
    .replace(/,\s*page=\{page\}/g, '');
  if (after !== before) {
    fs.writeFileSync(file, after, 'utf8');
    changed++;
    console.log(`updated ${rel}`);
  }
}
console.log(`${changed} file(s) updated`);
