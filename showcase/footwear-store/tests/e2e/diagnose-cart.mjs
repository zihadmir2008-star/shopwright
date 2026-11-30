import { chromium } from 'playwright';
import pg from 'pg';

const BASE = 'http://localhost:3000';
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

page.on('console', (m) => console.log(`[${m.type()}] ${m.text().slice(0, 300)}`));
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message.slice(0, 300)}`));

await page.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'networkidle' });
console.log('cookies before:', (await context.cookies()).map((c) => c.name));

const sizes = page
  .locator('fieldset')
  .filter({ has: page.locator('legend', { hasText: 'Size' }) })
  .locator('button:not([disabled])');
console.log('enabled size buttons:', await sizes.count());
await sizes.first().click();
console.log('after size click, submit disabled:', await page.locator('button[type=submit]').first().isDisabled());

await page.locator('button[type=submit]').first().click();
await page.waitForTimeout(4000);

console.log('cookies after:', (await context.cookies()).map((c) => `${c.name}=${c.value.slice(0, 12)}`));

const status = await page.locator('[role=status]').first().textContent().catch(() => null);
console.log('action status message:', JSON.stringify(status));

await page.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
console.log('cart body snippet:', (await page.textContent('body'))?.replace(/\s+/g, ' ').slice(0, 400));

const client = new pg.Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/footwear' });
await client.connect();
for (const t of ['carts', 'cart_items']) {
  const r = await client.query(`select count(*)::int n from ${t}`);
  console.log(`${t}:`, r.rows[0].n);
}
const rows = await client.query('select id, session_key, user_id from carts limit 5');
console.log('carts:', JSON.stringify(rows.rows));
await client.end();
await browser.close();
