import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const SRC = path.join(ROOT, 'docs', 'media', 'workflow.html');

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 900, height: 600 },
  deviceScaleFactor: 0.7,
});
await page.goto(`file:///${SRC.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });

for (const t of [0, 1.5, 3, 4.5, 6, 7.5]) {
  await page.evaluate((time) => window.__applyAt(time), t);
  await page.waitForTimeout(600); // let the CSS transition settle
  const state = await page.evaluate(() => ({
    active: [...document.querySelectorAll('.step')].map((e) => e.classList.contains('on')),
    phase: document.getElementById('phase').textContent,
    bar: document.getElementById('bar').style.width,
  }));
  const shot = await page.screenshot({ type: 'png' });
  let h = 0x811c9dc5;
  for (let i = 0; i < shot.length; i++) {
    h ^= shot[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  console.log(
    `t=${t}s  phase=${state.phase.padEnd(20)} bar=${String(state.bar).padEnd(8)} on=[${state.active
      .map((v) => (v ? 'X' : '.'))
      .join('')}]  screenshot=${h.toString(16)}`,
  );
}
await browser.close();
