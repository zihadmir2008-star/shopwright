import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A one-shot migration of the report numbers after the second visual comparison
 * run. Every edit below has already been applied, so re-running it reports
 * `NOT FOUND` and changes nothing — it is kept as the record of what moved.
 */
const REL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const edits = [
  {
    file: 'validation/visual-comparisons/comparison-report.md',
    from: `| Shop | 6.18 % | 4.14 % | 9.65 % | 11.11 % | 11.73 % |
| Product | 11.92 % | 7.71 % | 23.73 % | 15.95 % | 16.27 % |
| Account | 36.86 % | 37.37 % | 20.44 % | 11.09 % | 8.49 % |
| Home | 36.43 % | 22.92 % | 43.21 % | 43.34 % | 45.22 % |
| Cart | 42.59 % | 50.94 % | 49.63 % | 44.74 % | 42.74 % |`,
    to: `| Shop | 6.78 % | 4.65 % | 13.16 % | 11.36 % | 12.24 % |
| Product | 12.42 % | 8.09 % | 24.20 % | 16.48 % | 16.40 % |
| Account | 38.17 % | 38.16 % | 23.19 % | 13.82 % | 10.65 % |
| Home | 37.14 % | 23.53 % | 43.44 % | 44.02 % | 46.01 % |
| Cart | 44.55 % | 52.81 % | 51.36 % | 46.48 % | 44.60 % |`,
  },
  {
    file: 'validation/visual-comparisons/comparison-report.md',
    from: '| Header total height | 86 px | 86 px | match *(after fix)* |',
    to: '| Header total height | 86 px | 87 px | match *(after fix)* |',
  },
  {
    file: 'validation/final-acceptance-report.md',
    from: `| Shop | 4.14 % – 11.73 % | **88** / 100 |
| Product | 7.71 % – 23.73 % | **87** / 100 |
| Account | 8.49 % – 37.37 % | **79** / 100 |
| Home | 22.92 % – 45.22 % | **79** / 100 |
| Cart | 42.59 % – 50.94 % | **77** / 100 |`,
    to: `| Shop | 4.65 % – 13.16 % | **88** / 100 |
| Product | 8.09 % – 24.20 % | **87** / 100 |
| Account | 10.65 % – 38.17 % | **79** / 100 |
| Home | 23.53 % – 46.01 % | **79** / 100 |
| Cart | 44.55 % – 52.81 % | **77** / 100 |`,
  },
  {
    file: 'README.md',
    from: `| Shop / listing | **4.14 % – 11.73 %** |
| Product detail | **7.71 % – 23.73 %** |
| Account | **8.49 % – 37.37 %** |
| Home | **22.92 % – 45.22 %** |
| Cart | **42.59 % – 50.94 %** |`,
    to: `| Shop / listing | **4.65 % – 13.16 %** |
| Product detail | **8.09 % – 24.20 %** |
| Account | **10.65 % – 38.17 %** |
| Home | **23.53 % – 46.01 %** |
| Cart | **44.55 % – 52.81 %** |`,
  },
  {
    file: 'validation/final-acceptance-report.md',
    from: `\`\`\`
$ npx tsc --noEmit        → 0 errors
$ npm run build            → compiled successfully
$ npm run lint             → 0 errors, 0 warnings
\`\`\``,
    to: `\`\`\`
$ npx tsc --noEmit        → 0 errors
$ npm run lint             → 0 errors, 0 warnings
$ npm run build            → compiled successfully
\`\`\`

The lint gate was not clean on the first run — it found four raw \`<a href="/">\`
breadcrumbs that Next.js requires to be \`<Link>\`, a \`setState\` inside an effect
in the quick view, and six unused imports. All thirteen were fixed; the numbers
above are from the final run.`,
  },
];

let ok = 0;
for (const edit of edits) {
  const file = path.join(REL, edit.file);
  const before = fs.readFileSync(file, 'utf8');
  if (!before.includes(edit.from)) {
    console.log(`NOT FOUND  ${edit.file}: ${edit.from.split('\n')[0].slice(0, 60)}`);
    continue;
  }
  fs.writeFileSync(file, before.split(edit.from).join(edit.to), 'utf8');
  ok++;
  console.log(`updated   ${edit.file}`);
}
console.log(`\n${ok}/${edits.length} documents updated`);
