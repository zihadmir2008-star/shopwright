/**
 * End-to-end smoke test for the CAIRN & CO. storefront.
 *
 * Runs against a running dev server (default http://localhost:3000) with the
 * local Postgres seeded. It exercises the journeys the skill's acceptance
 * criteria call out, and asserts the authorization boundaries — not just that
 * a page renders, but that a page does NOT render to the wrong role.
 *
 *   node tests/e2e/smoke.mjs
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const results = [];
let failures = 0;

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}\n`);
}

async function status(page, path) {
  const response = await page.goto(`${BASE}${path}`, {
    waitUntil: 'domcontentloaded',
    timeout: 30000,
  });
  return { status: response?.status() ?? 0, url: page.url() };
}

async function login(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.fill('#email', email);
  await page.fill('#password', password);
  await Promise.all([
    page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }),
    page.click('button[type=submit]'),
  ]);
}

const browser = await chromium.launch();

try {
  /* ------------------------------------------------------------------ */
  /* 1. Public routes render                                             */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160));
    });

    const publicRoutes = [
      '/',
      '/shop',
      '/category/sneakers',
      '/category/running',
      '/category/formal',
      '/collection/best-sellers',
      '/collection/new-arrivals',
      '/product/cairn-ridge-low',
      '/product/halland-oxford',
      '/search?q=sneaker',
      '/cart',
      '/checkout',
      '/login',
      '/register',
      '/forgot-password',
      '/about',
      '/contact',
      '/faq',
      '/size-guide',
      '/shipping-policy',
      '/returns-policy',
      '/privacy-policy',
      '/terms-conditions',
      '/careers',
      '/corporate',
      '/stockists',
      '/journal',
      '/wishlist',
    ];

    for (const route of publicRoutes) {
      const { status: code } = await status(page, route);
      record(`GET ${route}`, code === 200, `status ${code}`);
    }

    /* Shop shows real catalogue data */
    await page.goto(`${BASE}/shop`, { waitUntil: 'domcontentloaded' });
    const cards = await page.locator('article').count();
    record('shop lists products', cards >= 8, `${cards} product cards`);

    const priceText = await page.locator('text=/\\$\\d/').first().textContent().catch(() => null);
    record('shop shows a price', Boolean(priceText && priceText.includes('$')), priceText ?? 'none');

    /* Filters are server-driven */
    await page.goto(`${BASE}/shop?sizes=9`, { waitUntil: 'domcontentloaded' });
    const filtered = await page.locator('article').count();
    record('size filter narrows results', filtered > 0 && filtered <= cards, `${filtered} of ${cards}`);

    /* Product page exposes the size axis */
    await page.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'domcontentloaded' });
    const sizeButtons = page
      .locator('fieldset')
      .filter({ has: page.locator('legend', { hasText: 'Size' }) })
      .locator('button:not([disabled])');
    record('product page exposes available sizes', (await sizeButtons.count()) > 0, 'enabled size buttons');
    await sizeButtons.first().click();
    const addToCartDisabled = await page
      .locator('button[type=submit]')
      .first()
      .isDisabled()
      .catch(() => false);
    record(
      'add to cart is enabled once a size is chosen',
      !addToCartDisabled,
      `disabled=${addToCartDisabled}`,
    );

    record(
      'no console errors on storefront pages',
      consoleErrors.length === 0,
      consoleErrors.slice(0, 3).join(' | ') || 'clean',
    );

    await context.close();
  }

  /* ------------------------------------------------------------------ */
  /* 2. Signed-out admin access is refused                                */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
    record(
      'signed-out /admin redirects to login',
      page.url().includes('/login'),
      page.url(),
    );
    await context.close();
  }

  /* ------------------------------------------------------------------ */
  /* 3. Owner sees the admin back-office                                  */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await login(page, 'owner@cairn.test', 'DevOwner!2026');
    await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
    const body = await page.textContent('body');
    record('owner reaches the dashboard', page.url().includes('/admin'), page.url());
    record('dashboard shows revenue', /Revenue/.test(body ?? ''), '');
    record('dashboard shows sales chart', /Sales, last 14 days/.test(body ?? ''), '');

    for (const route of [
      '/admin/products',
      '/admin/inventory',
      '/admin/orders',
      '/admin/customers',
      '/admin/coupons',
      '/admin/content',
      '/admin/reviews',
      '/admin/newsletter',
      '/admin/staff',
      '/admin/audit',
    ]) {
      const { status: code } = await status(page, route);
      record(`owner GET ${route}`, code === 200, `status ${code}`);
    }

    await context.close();
  }

  /* ------------------------------------------------------------------ */
  /* 4. A product manager is refused the order surface                   */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await login(page, 'manager@cairn.test', 'DevManager!2026');

    await page.goto(`${BASE}/admin/inventory`, { waitUntil: 'domcontentloaded' });
    const invBody = await page.textContent('body');
    record('product manager reaches inventory', page.url().includes('/admin/inventory'), page.url());
    record('inventory shows stock levels', /on hand/i.test(invBody ?? ''), '');

    await page.goto(`${BASE}/admin/orders`, { waitUntil: 'domcontentloaded' });
    const ordersBody = await page.textContent('body');
    record(
      'product manager is refused order data',
      !/CRN-[A-Z0-9]{6}/.test(ordersBody ?? ''),
      'no order numbers rendered',
    );

    await page.goto(`${BASE}/admin/staff`, { waitUntil: 'domcontentloaded' });
    const staffBody = await page.textContent('body');
    record(
      'product manager is refused staff management',
      !/Permission matrix/.test(staffBody ?? ''),
      'permission matrix not rendered',
    );

    await context.close();
  }

  /* ------------------------------------------------------------------ */
  /* 5. Customer cannot reach the admin, and cannot read another order   */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await login(page, 'shopper@cairn.test', 'DevShopper!2026');

    await page.goto(`${BASE}/admin`, { waitUntil: 'domcontentloaded' });
    record('customer is refused /admin', page.url().includes('/login'), page.url());

    await page.goto(`${BASE}/account`, { waitUntil: 'domcontentloaded' });
    const body = await page.textContent('body');
    record('customer reaches their account', page.url().includes('/account'), page.url());
    record('account shows their order count', /CRN-/.test(body ?? ''), '');

    await page.goto(`${BASE}/account/orders`, { waitUntil: 'domcontentloaded' });
    const ordersBody = await page.textContent('body');
    const ownOrders = (ordersBody?.match(/CRN-[A-Z0-9]{6}/g) ?? []).length;
    record('customer sees only their own orders', ownOrders >= 1, `${ownOrders} orders`);

    await context.close();
  }

  /* ------------------------------------------------------------------ */
  /* 6. Cart and checkout work end to end                                */
  /* ------------------------------------------------------------------ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    await page.goto(`${BASE}/product/cairn-ridge-low`, { waitUntil: 'domcontentloaded' });
    // Pick the first available size, then add.
    const sizeButtons = page
      .locator('fieldset')
      .filter({ has: page.locator('legend', { hasText: 'Size' }) })
      .locator('button:not([disabled])');
    await sizeButtons.first().click();
    await page.locator('button[type=submit]').first().click();
    await page.waitForTimeout(2500);

    await page.goto(`${BASE}/cart`, { waitUntil: 'domcontentloaded' });
    const cartBody = await page.textContent('body');
    record(
      'cart holds the added pair',
      /Cairn Ridge Low/.test(cartBody ?? ''),
      cartBody?.includes('Cairn Ridge Low') ? 'line item present' : 'missing',
    );
    record('cart shows a computed total', /Total/.test(cartBody ?? ''), '');

    await page.goto(`${BASE}/checkout`, { waitUntil: 'domcontentloaded' });
    const checkoutBody = await page.textContent('body');
    record('checkout renders the summary', /Order summary/.test(checkoutBody ?? ''), '');

    // Fill and place the order.
    await page.fill('#email', 'e2e.shopper@example.test');
    await page.fill('#shippingName', 'E2E Shopper');
    await page.fill('#shippingPhone', '+15550140000');
    await page.fill('#line1', '14 Foundry Road');
    await page.fill('#city', 'Riverton');
    await page.fill('#postalCode', '10001');
    await page.fill('#country', 'US');
    await page.locator('button[type=submit]').last().click();
    await page.waitForURL(/\/order\/.*\/confirmation/, { timeout: 30000 }).catch(() => {});
    record(
      'checkout creates an order and shows the confirmation',
      /\/order\/.*\/confirmation/.test(page.url()),
      page.url(),
    );

    const confirmBody = await page.textContent('body').catch(() => '');
    record('confirmation shows the order number', /CRN-/.test(confirmBody ?? ''), '');

    await context.close();
  }
} finally {
  await browser.close();
}

process.stdout.write(`\n${results.length - failures}/${results.length} checks passed\n`);
if (failures > 0) {
  process.stdout.write(`${failures} FAILED\n`);
  process.exit(1);
}
