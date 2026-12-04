import fs from 'node:fs';
import path from 'node:path';

const APP =
  'D:/Organized/01_Coding_Projects/Skills Dev/E-commerce Web Build Skill/universal-premium-web-architect-release/showcase/footwear-store/src';

const from = `            page={result.page}
            pages={result.pages}
          
        page={page}
        pages={pages}
      />`;
const to = `            page={result.page}
            pages={result.pages}
          />`;

for (const rel of [
  'app/(storefront)/collection/[slug]/page.tsx',
  'app/(storefront)/search/page.tsx',
]) {
  const file = path.join(APP, rel);
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(from)) {
    console.log(`NOT FOUND in ${rel}`);
    continue;
  }
  fs.writeFileSync(file, before.split(from).join(to), 'utf8');
  console.log(`cleaned ${rel}`);
}
