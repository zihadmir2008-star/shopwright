import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const dir = path.join(ROOT, 'showcase', 'footwear-store', 'public', 'products');
const out = path.join(ROOT, 'tools', 'contact-sheet.html');
const png = path.join(ROOT, 'validation', 'visual-comparisons', 'product-art-contact-sheet.png');

const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.svg') && f !== 'placeholder.svg')
  .sort();

const items = files
  .map(
    (f) =>
      `<figure><img src="../showcase/footwear-store/public/products/${f}" alt=""><figcaption>${f}</figcaption></figure>`,
  )
  .join('\n');

const html = `<!doctype html><meta charset="utf-8"><style>body{font-family:sans-serif;background:#fbfaf8;margin:0;padding:16px}main{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}figure{margin:0;background:#fff;border:1px solid #e7e5e4;border-radius:8px;overflow:hidden}img{width:100%;display:block}figcaption{font-size:10px;padding:4px 6px;color:#78716c}</style><main>${items}</main>`;

fs.writeFileSync(out, html);
process.stdout.write(`contact sheet: ${files.length} images\n`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
await page.goto(`file:///${out.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });
await page.screenshot({ path: png, fullPage: true });
await browser.close();
process.stdout.write(`rendered ${png}\n`);
