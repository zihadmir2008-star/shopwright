/**
 * Captures the showcase gallery images that need an authenticated session:
 * the admin back-office and a cart with real line items.
 *
 *   node tools/capture-admin.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] ?? path.join(process.cwd(), '..', '..'));
const BASE = process.env.IMPLEMENTATION_URL ?? 'http://localhost:3000';
const SHOTS = path.join(ROOT, 'docs', 'media', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

async function shot(name) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOTS, name) });
  process.stdout.write(`captured ${name}\n`);
}

/* ---------------- admin ---------------- */
await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
await page.fill('#email', 'owner@cairn.test');
await page.fill('#password', 'DevOwner!2026');
await Promise.all([
  page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }),
  page.click('button[type=submit]'),
]);

for (const [route, name] of [
  ['/admin', 'admin-dashboard.png'],
  ['/admin/inventory', 'admin-inventory.png'],
  ['/admin/orders', 'admin-orders.png'],
]) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
  await shot(name);
}

/* ---------------- populated cart ---------------- */
const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const guestPage = await guest.newPage();
await guestPage.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'networkidle' });
await guestPage
  .locator('fieldset')
  .filter({ has: guestPage.locator('legend', { hasText: 'Size' }) })
  .locator('button:not([disabled])')
  .first()
  .click();
await guestPage.locator('button[type=submit]').first().click();
await guestPage.waitForTimeout(2500);
await guestPage.goto(`${BASE}/cart`, { waitUntil: 'networkidle' });
await guestPage.screenshot({ path: path.join(SHOTS, 'cart-populated.png') });
process.stdout.write('captured cart-populated.png\n');

/* ---------------- populated checkout ---------------- */
await guestPage.goto(`${BASE}/checkout`, { waitUntil: 'networkidle' });
await guestPage.screenshot({ path: path.join(SHOTS, 'checkout.png') });
process.stdout.write('captured checkout.png\n');

await guest.close();
await browser.close();
process.stdout.write('done\n');
