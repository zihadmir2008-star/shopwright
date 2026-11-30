import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const GIF = path.join(ROOT, 'docs', 'media', 'workflow-animation.gif');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
await page.setContent(
  `<body style="margin:0;background:#000"><img src="file:///${GIF.replace(/\\/g, '/')}" width="700"></body>`,
);
await page
  .waitForFunction(
    () => {
      const i = document.querySelector('img');
      return i && i.complete && i.naturalWidth > 0;
    },
    { timeout: 15000 },
  )
  .catch(() => {});

const samples = [];
for (const wait of [250, 700, 700, 700, 700, 700]) {
  await page.waitForTimeout(wait);
  // Screenshot the page, not the canvas: a canvas draws the GIF's poster frame,
  // whereas a screenshot captures what is actually on screen right now.
  const shot = await page.screenshot({ type: 'png' });
  let h = 0x811c9dc5;
  for (let i = 0; i < shot.length; i++) {
    h ^= shot[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  samples.push({ hash: h.toString(16), bytes: shot.length });
}
await browser.close();

const hashes = samples.map((s) => s.hash);
const unique = new Set(hashes);
console.log('screenshot hashes:', hashes.join(' '));
console.log(`distinct frames seen on screen: ${unique.size} of ${samples.length}`);
console.log(`file size: ${(fs.statSync(GIF).size / 1024 / 1024).toFixed(2)} MB`);

if (unique.size < 2) {
  console.error('FAIL: the GIF does not animate on screen');
  process.exit(1);
}
console.log('\nOK: the GIF decodes, renders and animates in a browser.');
