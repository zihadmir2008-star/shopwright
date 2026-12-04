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

/* Pages that now use <Link> in the breadcrumb need the import. */
for (const rel of [
  'app/(storefront)/category/[slug]/page.tsx',
  'app/(storefront)/collection/[slug]/page.tsx',
  'app/(storefront)/search/page.tsx',
]) {
  patch(
    rel,
    "import type { Metadata } from 'next';",
    "import type { Metadata } from 'next';\nimport Link from 'next/link';",
    `import Link in ${rel}`,
  );
}

/*
 * The quick view reset the selected size in an effect when the colour changed.
 * Reset it where the change happens instead: an effect that sets state on a
 * dependency change causes a second render pass for no reason.
 */
patch(
  'components/quick-view-dialog.tsx',
  `  useEffect(() => {
    setSize('');
    setState({ ok: false });
  }, [colour]);

`,
  '',
  'remove the setState-in-effect from the quick view',
);

patch(
  'components/quick-view-dialog.tsx',
  'onClick={() => setColour(c)}',
  `onClick={() => {
                    setColour(c);
                    setSize('');
                    setState({ ok: false });
                  }}`,
  'reset the size when the colour changes',
);

for (const r of results) {
  process.stdout.write(`${r.status.padEnd(16)} ${r.label}\n`);
}
const bad = results.filter((r) => r.status !== 'applied' && !r.status.startsWith('applied'));
process.stdout.write(`\n${results.length - bad.length}/${results.length} applied\n`);
if (bad.length) process.exit(1);
