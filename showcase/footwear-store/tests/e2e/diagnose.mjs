import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

page.on('console', (m) => {
  if (m.type() === 'error') console.log(`\n[console.error]\n${m.text()}\n`);
});
page.on('pageerror', (e) => console.log(`\n[pageerror] ${e.stack}\n`));

for (const route of ['/', '/shop', '/product/cairn-ridge-low', '/faq', '/about', '/cart', '/wishlist']) {
  console.log(`\n===== ${route} =====`);
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
}

console.log('\n===== product page fieldset structure =====');
await page.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'networkidle' });
const fieldsets = await page.locator('fieldset').all();
console.log('fieldset count:', fieldsets.length);
for (let i = 0; i < fieldsets.length; i++) {
  const legend = await fieldsets[i].locator('legend').textContent().catch(() => null);
  const buttons = await fieldsets[i].locator('button').all();
  const states = [];
  for (const b of buttons) {
    states.push({
      text: (await b.textContent())?.trim().slice(0, 12),
      disabled: await b.isDisabled(),
    });
  }
  console.log(`fieldset[${i}] legend=${JSON.stringify(legend)} buttons=${JSON.stringify(states)}`);
}

await browser.close();
