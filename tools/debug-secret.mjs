import fs from 'node:fs';

const pkg = process.argv[2];
const re =
  /\bsupabase[_-]?(?:service[_-]?role|anon)[_-]?key\s*[:=]\s*['"]?[A-Za-z0-9._-]{20,}/i;

for (const f of ['references/application-security.md', 'templates/env.example.template']) {
  const t = fs.readFileSync(`${pkg}/${f}`, 'utf8');
  let m;
  while ((m = re.exec(t)) !== null) {
    const line = t.slice(0, m.index).split('\n').length;
    console.log(`${f}:${line} -> ${JSON.stringify(m[0])}`);
    re.lastIndex = m.index + 1;
  }
}
