# Testing & Quality Assurance Reference

The build loop, the test strategy for this stack, the responsive matrix, the console-hygiene
fixtures, and the honest completion report.

Applies to: Vitest, Playwright, axe-core, Supabase local stack, Next.js App Router,
TypeScript strict, ESLint.

Sibling references (path is relative to the skill root):
`references/acceptance-criteria.md`, `references/accessibility-and-performance.md`,
`references/seo-and-content.md`, `references/backend-architecture.md`,
`references/authentication-and-rbac.md`, `references/application-security.md`,
`templates/qa-checklist.md`, `templates/env.example.template`.

---

## 1. The loop

```
STUDY → PLAN → BUILD → CHECK → REFINE → READY
          ▲                          │
          └──────────────────────────┘
```

`REFINE` loops back to `BUILD` until every acceptance criterion in
`references/acceptance-criteria.md` passes. `CHECK` is a gate, not a formality: if a check
fails, the work is not done, and the loop continues. The agent never skips `CHECK` because
the feature "looks finished".

| Phase | What it produces | Exit criteria |
| --- | --- | --- |
| **STUDY** | Archetype classification, a content inventory, a schema sketch, a route map | The archetype is written down; every page the archetype requires is listed; every content field is mapped to a real source (user input, database row, or explicitly empty) |
| **PLAN** | Design tokens, component inventory, route/component tree, migration plan, test plan, the coverage priority matrix | Every route has a component owner; every table has a migration; the critical journeys are enumerated |
| **BUILD** | The working application: schema, migrations, server code, UI, config | `npm run build` succeeds; the app starts and the main route renders |
| **CHECK** | Test results at every layer: typecheck, lint, unit, integration, E2E, a11y, responsive, console hygiene | Every check ran and its result is recorded — pass or fail. A check that could not run is recorded as **not run**, with the reason |
| **REFINE** | The defect list from CHECK, then fixes, then a re-run of the affected checks | The defects from the last CHECK round are fixed or explicitly accepted with a stated reason; the failed checks are re-run and now pass |
| **READY** | The completion report | Every acceptance criterion is either passed or reported honestly as failed, unverified, or blocked |

### 1.1 Why CHECK is a gate

A build that compiles is not a working site. The most common failure in this stack is not a
crash — it is a page that renders with the wrong price, an overflow at 360 px, a console
error nobody read, or an RLS policy that leaks another user's order. Those are only found by
running the checks.

Rules:

- `CHECK` runs the **full** gate list every round: typecheck, lint, unit, integration, E2E,
  a11y, responsive, console hygiene. Re-running only the failed test is not enough — a fix
  can break a different test.
- A test that fails intermittently ("flaky") is a failing test until proven otherwise. Do
  not re-run until it passes and move on. Fix the flake or report it.
- A check that cannot run in the current environment is reported as **not run** in the
  completion report, with the exact reason and the exact command a human should run.
  It is never reported as a pass.
- `REFINE` repeats until the acceptance criteria pass or until the remaining defects are
  blocked on something outside the code (a missing credential, a third-party API key). A
  blocked defect is reported, not silently dropped.

---

## 2. Test strategy

### 2.1 The pyramid in this stack

| Layer | Tool | What belongs here | Typical count |
| --- | --- | --- | --- |
| Unit | Vitest | Pure business logic: pricing, discounts, tax, stock transitions, permission decisions, slug and URL helpers, money formatting, order state machine | Dozens to low hundreds |
| Integration | Vitest + local Supabase | Anything that touches Postgres, RLS policies, Server Actions, auth helpers, and route handlers | Tens |
| E2E | Playwright | Critical user journeys only: the journeys a paying customer actually completes | A handful per archetype |
| Visual | Playwright snapshots | Key pages at the six supported viewports | Snapshots of the key pages |

Why the pyramid is shaped this way in a Next.js App Router app:

- Business logic must be extracted into plain modules with no React or Next.js import, so it
  can be unit-tested in milliseconds. If pricing lives inside a React component, it cannot
  be tested without rendering the component.
- RLS is the security boundary. It is invisible to unit tests and only observable against a
  real database, so it must have integration tests. This is the single highest-value test
  category in this package.
- E2E is slow and brittle; use it for journeys, not for logic. A discount rule tested by
  clicking through the checkout is a slow test that breaks on every UI change.
- Visual snapshots catch regressions that no functional test sees, but they are noisy. Scope
  them to pages that matter and review every diff.

### 2.2 Coverage priority matrix

Prioritise by money and by trust. A bug in the checkout costs a sale; a bug in the admin
footer costs nothing.

| Journey | Ecommerce | SaaS | Restaurant | Portfolio |
| --- | --- | --- | --- | --- |
| Browse catalogue | P1 | P2 | P1 (menu) | P2 |
| Filter / search | P1 | P2 | P1 | P2 |
| Product / detail page renders correct price and stock | P1 | P1 | P1 | P1 |
| Add to cart / start trial / book a table | P1 | P1 | P1 | P3 |
| Checkout completes and writes an order | P1 | P1 | P1 | P3 |
| Payment intent created and confirmed in test mode | P1 | P1 | P2 | P3 |
| Order / booking confirmation shown | P1 | P1 | P1 | P3 |
| User signs up, signs in, signs out | P1 | P1 | P1 | P3 |
| User views only their own data | P1 | P1 | P1 | P3 |
| Admin creates/edits a record | P1 | P2 | P1 | P3 |
| Admin changes an order status | P1 | P2 | P1 | P3 |
| Admin action appears in an audit log | P1 | P2 | P2 | P3 |
| Contact / enquiry form submits | P2 | P1 | P1 | P1 |
| Newsletter or notification signup | P3 | P2 | P2 | P2 |
| Analytics / stats page renders | P3 | P2 | P2 | P3 |

P1 = must have an automated test before READY. P2 = must have one when the surface exists.
P3 = manual check recorded in `templates/qa-checklist.md`.

**Ecommerce critical journey:** browse → filter → product detail page → add to cart →
checkout → order confirmation.

**Admin critical journey:** sign in → manage a product → update an order → the audit log
shows the change.

### 2.3 Test the route as the role it runs as

A service-layer suite calls your functions directly, and your functions usually run as
the database owner. The HTTP request does not. The gap between those two facts is where
a whole class of defect lives:

- a role with no `SELECT` on the table that holds its own session row — every
  authenticated page returns 500, and every service-layer test passes;
- a role that needs to see part of a table it may not read, where the fix belongs in a
  narrow `SECURITY DEFINER` function rather than in a grant;
- a column the driver returns as a `Date` or a `numeric` string, which only breaks
  when a component renders it.

So add a route-level suite that drives the real HTTP surface with the real runtime
role, and assert on the **response**, not on the database:

```
public page            → 200 and the expected marker in the body
signed-in page         → 200 with the session cookie
write that must succeed→ 2xx and the row it claims to have written
write that must fail   → 4xx, not 500 and not a stack trace
```

The refusal cases are the ones that earn their keep. A route that always returns 200
passes a naive smoke test; a route that returns 500 on a missing privilege or a
missing grant passes it too. Assert the status code *and* one piece of expected
content, so a page that renders an error boundary still fails.

Build it as one script that starts the app, walks the routes, and exits non-zero on
the first mismatch, so it can run in CI as a job rather than as a note in a report.
`tools/smoke-scenarios.mjs` in the reference release is a working example: 52 checks
across five applications, which found three defects that 80 database-level assertions
had passed over.

---

## 3. Vitest setup

```bash
npm install --save-dev vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom
```

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const alias = {
  '@': fileURLToPath(new URL('./src', import.meta.url)),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    projects: [
      {
        // Pure business logic and React component tests. No database, no network.
        name: 'unit',
        environment: 'jsdom',
        globals: true,
        setupFiles: ['./vitest.setup.ts'],
        include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
        exclude: ['src/**/*.integration.test.ts', 'src/**/integration/**'],
        coverage: {
          provider: 'v8',
          reporter: ['text', 'html'],
          include: ['src/lib/**/*.ts'],
          exclude: ['src/lib/**/*.test.ts', 'src/lib/supabase/**'],
        },
      },
      {
        // Tests that touch Postgres, RLS, and auth. They need a running local Supabase
        // stack and the credentials from .env.test.local.
        name: 'integration',
        environment: 'node',
        globals: true,
        include: ['src/**/*.integration.test.ts', 'src/**/integration/**/*.test.ts'],
        setupFiles: ['./vitest.integration.setup.ts'],
        testTimeout: 30_000,
        hookTimeout: 30_000,
        // A shared database is mutated by these tests; run them in a single fork so the
        // seeded rows are not interleaved.
        pool: 'forks',
        poolOptions: { forks: { singleFork: true } },
      },
    ],
  },
});
```

```ts
// vitest.setup.ts
import '@testing-library/jest-dom/vitest';
```

```ts
// vitest.integration.setup.ts
import { config } from 'dotenv';

// The integration project reads its credentials from .env.test.local, which is
// git-ignored. Fail loudly when they are missing rather than skipping the suite.
config({ path: '.env.test.local' });

const required = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
] as const;

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(
    `Missing integration test credentials: ${missing.join(', ')}. ` +
      'Run `supabase start` and fill in .env.test.local from `supabase status`.',
  );
}
```

`--project unit` and `--project integration` in `package.json` select the projects above.

---

## 4. Unit test: pricing and discounts

The pricing module must be a pure function over plain data so it can be tested without a
database or a component.

```ts
// src/lib/pricing/calculate.ts
export type PriceBreakdown = {
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  shippingMinor: number;
  totalMinor: number;
  appliedPromotion: string | null;
};

export type CartLine = {
  productId: string;
  unitPriceMinor: number;
  quantity: number;
};

export type Promotion =
  | { kind: 'percentage'; code: string; percentOff: number; maxDiscountMinor?: number }
  | { kind: 'fixed'; code: string; amountOffMinor: number };

export type PricingInput = {
  lines: CartLine[];
  promotion: Promotion | null;
  taxRateBasisPoints: number;
  shippingMinor: number;
  freeShippingThresholdMinor?: number;
};

export function calculateTotals(input: PricingInput): PriceBreakdown {
  const subtotalMinor = input.lines.reduce(
    (total, line) => total + line.unitPriceMinor * line.quantity,
    0,
  );

  let discountMinor = 0;
  let appliedPromotion: string | null = null;

  if (input.promotion && subtotalMinor > 0) {
    if (input.promotion.kind === 'percentage') {
      const raw = Math.round((subtotalMinor * input.promotion.percentOff) / 100);
      discountMinor = input.promotion.maxDiscountMinor
        ? Math.min(raw, input.promotion.maxDiscountMinor)
        : raw;
    } else {
      discountMinor = Math.min(input.promotion.amountOffMinor, subtotalMinor);
    }
    appliedPromotion = input.promotion.code;
  }

  const taxableMinor = Math.max(0, subtotalMinor - discountMinor);
  const taxMinor = Math.round((taxableMinor * input.taxRateBasisPoints) / 10_000);

  const qualifiesForFreeShipping =
    input.freeShippingThresholdMinor !== undefined &&
    taxableMinor >= input.freeShippingThresholdMinor;

  const shippingMinor = qualifiesForFreeShipping ? 0 : input.shippingMinor;

  return {
    subtotalMinor,
    discountMinor,
    taxMinor,
    shippingMinor,
    totalMinor: taxableMinor + taxMinor + shippingMinor,
    appliedPromotion,
  };
}
```

```ts
// src/lib/pricing/calculate.test.ts
import { describe, expect, it } from 'vitest';
import { calculateTotals, type CartLine } from './calculate';

const lines: CartLine[] = [
  { productId: 'a', unitPriceMinor: 12_500, quantity: 2 }, // 250.00
  { productId: 'b', unitPriceMinor: 4_999, quantity: 1 },  // 49.99
];

describe('calculateTotals', () => {
  it('sums the subtotal from lines', () => {
    const result = calculateTotals({
      lines,
      promotion: null,
      taxRateBasisPoints: 0,
      shippingMinor: 0,
    });

    expect(result.subtotalMinor).toBe(29_999);
    expect(result.totalMinor).toBe(29_999);
    expect(result.appliedPromotion).toBeNull();
  });

  it('applies a percentage promotion to the subtotal', () => {
    const result = calculateTotals({
      lines,
      promotion: { kind: 'percentage', code: 'WELCOME10', percentOff: 10 },
      taxRateBasisPoints: 0,
      shippingMinor: 0,
    });

    expect(result.discountMinor).toBe(3_000);
    expect(result.totalMinor).toBe(26_999);
    expect(result.appliedPromotion).toBe('WELCOME10');
  });

  it('caps a percentage promotion at the maximum discount', () => {
    const result = calculateTotals({
      lines,
      promotion: { kind: 'percentage', code: 'VIP', percentOff: 50, maxDiscountMinor: 2_000 },
      taxRateBasisPoints: 0,
      shippingMinor: 0,
    });

    expect(result.discountMinor).toBe(2_000);
    expect(result.totalMinor).toBe(27_999);
  });

  it('never discounts below zero', () => {
    const result = calculateTotals({
      lines: [{ productId: 'a', unitPriceMinor: 1_000, quantity: 1 }],
      promotion: { kind: 'fixed', code: 'BIG', amountOffMinor: 50_000 },
      taxRateBasisPoints: 0,
      shippingMinor: 0,
    });

    expect(result.discountMinor).toBe(1_000);
    expect(result.totalMinor).toBe(0);
  });

  it('calculates tax on the discounted subtotal, not the gross subtotal', () => {
    const result = calculateTotals({
      lines,
      promotion: { kind: 'percentage', code: 'WELCOME10', percentOff: 10 },
      taxRateBasisPoints: 1_500, // 15%
      shippingMinor: 0,
    });

    expect(result.taxMinor).toBe(4_050); // 15% of 26,999 rounded
    expect(result.totalMinor).toBe(31_049);
  });

  it('waives shipping above the free-shipping threshold', () => {
    const result = calculateTotals({
      lines,
      promotion: null,
      taxRateBasisPoints: 0,
      shippingMinor: 900,
      freeShippingThresholdMinor: 30_000,
    });

    expect(result.shippingMinor).toBe(900);

    const freeResult = calculateTotals({
      lines: [{ productId: 'a', unitPriceMinor: 35_000, quantity: 1 }],
      promotion: null,
      taxRateBasisPoints: 0,
      shippingMinor: 900,
      freeShippingThresholdMinor: 30_000,
    });

    expect(freeResult.shippingMinor).toBe(0);
  });

  it('returns zero for an empty cart', () => {
    const result = calculateTotals({
      lines: [],
      promotion: null,
      taxRateBasisPoints: 1_500,
      shippingMinor: 900,
    });

    expect(result).toEqual({
      subtotalMinor: 0,
      discountMinor: 0,
      taxMinor: 0,
      shippingMinor: 900,
      totalMinor: 900,
      appliedPromotion: null,
    });
  });
});
```

Note the assertions: exact integers, not ranges. Money is compared in minor units, so the
tests never lose precision to floating point.

---

## 5. Integration test: RLS denies cross-user reads

This test proves the security boundary. It runs against a real Postgres with the real
policies, using the Supabase local stack.

```bash
npm install --save-dev @supabase/supabase-js dotenv
```

```bash
# start the local Supabase stack (requires the Supabase CLI and Docker)
supabase start
supabase db reset
```

```ts
// src/lib/supabase/integration/rls.test.ts
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL as string;
const anonKey = process.env.SUPABASE_ANON_KEY as string;

function clientFor(accessToken: string): SupabaseClient {
  return createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let userAClient: SupabaseClient;
let userBClient: SupabaseClient;
let userAOrderId: string;

beforeAll(async () => {
  const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const userA = await admin.auth.admin.createUser({
    email: 'rls-a@example.test',
    password: 'Str0ngPassw0rd!',
  });
  const userB = await admin.auth.admin.createUser({
    email: 'rls-b@example.test',
    password: 'Str0ngPassw0rd!',
  });

  // Sign in with the anon key to obtain a real user JWT. The anon key is subject to RLS,
  // exactly as a browser session would be.
  const anon = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const sessionA = await anon.auth.signInWithPassword({
    email: 'rls-a@example.test',
    password: 'Str0ngPassw0rd!',
  });
  const sessionB = await anon.auth.signInWithPassword({
    email: 'rls-b@example.test',
    password: 'Str0ngPassw0rd!',
  });

  if (sessionA.error) throw sessionA.error;
  if (sessionB.error) throw sessionB.error;

  userAClient = clientFor(sessionA.data.session.access_token);
  userBClient = clientFor(sessionB.data.session.access_token);

  const inserted = await admin
    .from('orders')
    .insert({
      user_id: userA.user.id,
      status: 'pending',
      subtotal_minor: 4_999,
      discount_minor: 0,
      tax_minor: 0,
      shipping_minor: 0,
      total_minor: 4_999,
      currency: 'USD',
    })
    .select('id')
    .single();

  if (inserted.error) throw inserted.error;
  userAOrderId = inserted.data.id;
});

afterAll(async () => {
  const admin = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false },
  });
  await admin.from('orders').delete().eq('id', userAOrderId);
});

describe('orders row level security', () => {
  it('lets a user read their own order', async () => {
    const { data, error } = await userAClient.from('orders').select('*').eq('id', userAOrderId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });

  it('denies another user reading the same order', async () => {
    const { data, error } = await userBClient.from('orders').select('*').eq('id', userAOrderId);
    expect(error).toBeNull();
    // The policy filters the row out; it does not raise an error.
    expect(data).toEqual([]);
  });

  it('does not leak another user\'s order list', async () => {
    const { data } = await userBClient.from('orders').select('id');
    expect(data).not.toContainEqual({ id: userAOrderId });
  });

  it('denies a user updating another user\'s order', async () => {
    const { error } = await userBClient
      .from('orders')
      .update({ status: 'shipped' })
      .eq('id', userAOrderId);

    expect(error).toBeNull(); // the update matched zero rows
    const { data } = await userAClient.from('orders').select('status').eq('id', userAOrderId).single();
    expect(data!.status).toBe('pending');
  });

  it('denies a user deleting another user\'s order', async () => {
    const { error } = await userBClient.from('orders').delete().eq('id', userAOrderId);
    expect(error).toBeNull();
    const { data } = await userAClient.from('orders').select('id').eq('id', userAOrderId);
    expect(data).toHaveLength(1);
  });
});
```

The `orders` table must have RLS enabled, and the policy must be owner-scoped:

```sql
-- supabase/migrations/<timestamp>_orders.sql
alter table public.orders enable row level security;

create policy "users read their own orders"
  on public.orders for select
  using (auth.uid() = user_id);

create policy "users create their own orders"
  on public.orders for insert
  with check (auth.uid() = user_id);

create policy "users update their own orders"
  on public.orders for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No delete policy: a user cannot delete their order history.
```

The test above is a security regression test. If a future migration weakens a policy, the
test fails and the change is caught before it ships.

Run it with the local stack's credentials, in an environment file that never enters git:

```bash
# .env.test.local (git-ignored)
# SUPABASE_URL=http://127.0.0.1:54321
# SUPABASE_ANON_KEY=<value printed by `supabase status`>
# SUPABASE_SERVICE_ROLE_KEY=<value printed by `supabase status`>
npx vitest run --project integration --reporter=verbose
```

If the local Supabase stack is unavailable, this test is reported as **not run** — it is
never reported as passing. See the authz matrix in `references/authentication-and-rbac.md`.

---

## 6. Playwright setup

```bash
npm install --save-dev @playwright/test
npx playwright install --with-deps
```

```ts
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }], ['list']]
    : [['list']],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
      testIgnore: /global\.setup\.ts/,
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
      dependencies: ['setup'],
      testIgnore: /global\.setup\.ts/,
    },
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      NODE_ENV: 'production',
    },
  },
});
```

Run against a production build (`next build && next start`), not the dev server: the dev
server's behaviour differs from what users get, and the production build is what gets
deployed.

### 6.1 Global setup: seed the test data

```ts
// e2e/global.setup.ts
import { test as setup } from '@playwright/test';
import { seedTestData } from './helpers/seed';

setup('seed the database', async () => {
  await seedTestData();
});
```

```ts
// e2e/helpers/seed.ts
import { createClient } from '@supabase/supabase-js';

export async function seedTestData() {
  const admin = createClient(
    process.env.SUPABASE_URL as string,
    process.env.SUPABASE_SERVICE_ROLE_KEY as string,
    { auth: { persistSession: false } },
  );

  const { error } = await admin.from('products').upsert(
    {
      slug: 'olive-running-shoe',
      name: 'Olive running shoe',
      short_description: 'A daily trainer with a cushioned foam midsole.',
      status: 'published',
      hero_image_path: '/products/olive-running-shoe/hero.jpg',
      price_minor: 12_500,
      currency: 'USD',
      stock: 8,
    },
    { onConflict: 'slug' },
  );

  if (error) throw error;
}
```

The seed creates **only** fixtures the tests need. It never creates fake reviews, fake
customers, or fake testimonials in a table the public site reads.

### 6.2 E2E test: add to cart → checkout → order confirmation

```ts
// e2e/checkout.spec.ts
import { test, expect } from '@playwright/test';

test.describe('customer purchase journey', () => {
  test('adds a product to the cart and completes checkout', async ({ page }) => {
    // 1. browse
    await page.goto('/en/shop');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 2. filter
    await page.getByRole('button', { name: /filter/i }).click();
    await page.getByLabel(/size/i).selectOption('42');
    await page.getByRole('button', { name: /apply filters/i }).click();
    await expect(page).toHaveURL(/size=42/);

    // 3. product detail
    await page.getByRole('link', { name: /olive running shoe/i }).first().click();
    await expect(page.getByRole('heading', { level: 1, name: /olive running shoe/i })).toBeVisible();

    // 4. add to cart
    await page.getByLabel(/quantity/i).fill('2');
    await page.getByRole('button', { name: /add to cart/i }).click();

    const cartLink = page.getByRole('link', { name: /cart/i }).first();
    await expect(cartLink).toHaveAttribute('aria-label', /2 items/i);

    // 5. checkout
    await cartLink.click();
    await expect(page.getByRole('heading', { level: 1, name: /your cart/i })).toBeVisible();
    await expect(page.getByText(/2 × Olive running shoe/i)).toBeVisible();

    await page.getByRole('button', { name: /checkout/i }).click();

    await page.getByLabel(/email/i).fill('buyer@example.test');
    await page.getByLabel(/full name/i).fill('Test Buyer');
    await page.getByLabel(/address/i).fill('12 Test Street');
    await page.getByLabel(/city/i).fill('Testville');
    await page.getByLabel(/postal code/i).fill('10001');

    await page.getByRole('button', { name: /place order/i }).click();

    // 6. order confirmation
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+/);
    await expect(page.getByRole('heading', { level: 1, name: /order confirmed/i })).toBeVisible();
    await expect(page.getByText(/Test Buyer/)).toBeVisible();

    // The order total on the confirmation page must match the cart total that was shown.
    await expect(page.getByTestId('order-total')).toHaveText(/\$\s?250\.00/);
  });

  test('shows a validation summary when the checkout form is empty', async ({ page }) => {
    await page.goto('/en/checkout');
    await page.getByRole('button', { name: /place order/i }).click();

    const summary = page.getByRole('alert');
    await expect(summary).toBeVisible();
    await expect(summary).toContainText(/there is a problem/i);
    await expect(summary.getByRole('link').first()).toBeFocused();
  });
});
```

The E2E test asserts on **roles and accessible names**, not on CSS selectors. A test that
depends on a class name breaks on every restyle and passes even when the button is
unlabelled for a screen reader.

### 6.3 axe-core accessibility check in Playwright

```ts
// e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = ['/en', '/en/shop', '/en/products/olive-running-shoe', '/en/cart', '/en/checkout'];

for (const route of routes) {
  test(`axe: ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    const blocking = results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        nodes: violation.nodes.map((node) => node.target),
      }));

    expect(blocking).toEqual([]);
  });
}
```

See `references/accessibility-and-performance.md` for the a11y implementation rules and the
axe-core package installation.

---

## 7. Responsive verification

### 7.1 The viewport matrix

Six widths, every time: **360 px, 390 px, 768 px, 1024 px, 1440 px, and 1920 px** of CSS
viewport width. The values below are the widths this skill verifies.

| Viewport | CSS width | Viewport | Device class | What to check |
| --- | --- | --- | --- | --- |
| `mobile-small` | 360 px | 360 × 800 | Small Android (the narrowest common phone) | Horizontal overflow, wrapping nav, tap target size, text clipping, sticky header height |
| `mobile` | 390 px | 390 × 844 | Modern phone (iPhone 14/15 class) | Same as above plus the safe-area inset at the bottom, form field heights |
| `tablet` | 768 px | 768 × 1024 | Tablet portrait | Grid column count, navigation collapse breakpoint, image aspect ratios |
| `laptop-small` | 1024 px | 1024 × 768 | Small laptop / landscape tablet | Sidebar behaviour, container max width, table overflow |
| `laptop` | 1440 px | 1440 × 900 | Standard desktop | Full grid, hover states, header layout |
| `desktop-wide` | 1920 px | 1920 × 1080 | Large desktop | Content is centred and does not stretch edge to edge, no orphan whitespace |

### 7.2 Playwright multi-viewport project config

```ts
// playwright.responsive.config.ts
import { defineConfig, devices } from '@playwright/test';

const PORT = 3200;
const baseURL = `http://127.0.0.1:${PORT}`;

const viewports = [
  { name: 'mobile-small', width: 360, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop-small', width: 1024, height: 768 },
  { name: 'laptop', width: 1440, height: 900 },
  { name: 'desktop-wide', width: 1920, height: 1080 },
];

export default defineConfig({
  testDir: './e2e/responsive',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    screenshot: 'only-on-failure',
  },
  projects: viewports.map((viewport) => ({
    name: viewport.name,
    use: {
      ...devices['Desktop Chrome'],
      viewport: { width: viewport.width, height: viewport.height },
    },
  })),
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
```

```ts
// e2e/responsive/overflow.spec.ts
import { test, expect } from '@playwright/test';

const routes = ['/en', '/en/shop', '/en/products/olive-running-shoe', '/en/cart', '/en/checkout'];

for (const route of routes) {
  test(`no horizontal overflow at ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      return {
        scrollWidth: doc.scrollWidth,
        clientWidth: doc.clientWidth,
        overflowing: Array.from(document.querySelectorAll<HTMLElement>('body *'))
          .filter((element) => element.getBoundingClientRect().right > doc.clientWidth + 1)
          .slice(0, 5)
          .map((element) => `${element.tagName.toLowerCase()}.${element.className}`.slice(0, 120)),
      };
    });

    expect(
      overflow.overflowing,
      `horizontal overflow on ${route}: ${overflow.overflowing.join(', ')}`,
    ).toEqual([]);
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
  });
}
```

### 7.3 Visual snapshots at every viewport

```ts
// e2e/responsive/visual.spec.ts
import { test, expect } from '@playwright/test';

const pages = [
  { name: 'home', path: '/en' },
  { name: 'shop', path: '/en/shop' },
  { name: 'product', path: '/en/products/olive-running-shoe' },
  { name: 'cart', path: '/en/cart' },
];

for (const pageInfo of pages) {
  test(`visual snapshot: ${pageInfo.name}`, async ({ page }) => {
    await page.goto(pageInfo.path);
    // Freeze animations so the snapshot is stable.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveScreenshot(`${pageInfo.name}.png`, {
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
    });
  });
}
```

```bash
# update the snapshots only after reviewing each diff by eye
npx playwright test --config=playwright.responsive.config.ts --update-snapshots
```

Never run `--update-snapshots` as a reflex. A snapshot change is a design change; read the
diff before accepting it.

### 7.4 Manual review record

Automation catches overflow and broken states; it does not catch ugly. For each of the six
widths, review the key pages and record the finding in `templates/qa-checklist.md`:

| Width | Page | Finding | Severity | Status |
| --- | --- | --- | --- | --- |
| 360 | Home | — | — | — |
| 360 | Shop | — | — | — |
| 390 | Product | — | — | — |
| 390 | Cart | — | — | — |
| 768 | Home | — | — | — |
| 768 | Shop | — | — | — |
| 1024 | Checkout | — | — | — |
| 1024 | Account | — | — | — |
| 1440 | Home | — | — | — |
| 1440 | Shop | — | — | — |
| 1440 | Admin | — | — | — |
| 1920 | Home | — | — | — |
| 1920 | Shop | — | — | — |

What to look for at each width:

- **360 / 390**: no horizontal scrollbar; the nav collapses to a menu button; the menu
  drawer fits the viewport height; buttons are at least 24×24 px (prefer 36×36); the
  checkout form fields are at least 44 px tall; long product names wrap rather than clip;
  the sticky header does not cover the first heading.
- **768**: the product grid goes from one to two columns; the filter panel becomes a
  drawer or a stacked block; images keep their aspect ratio.
- **1024**: the content container stops growing; wide tables scroll inside their own
  container rather than the page.
- **1440 / 1920**: the grid reaches its maximum column count; the content is centred with
  a max width; no element stretches to the full 1920 px; hover states work.

### 7.5 Tap target measurement

```ts
// e2e/responsive/tap-targets.spec.ts
import { test, expect } from '@playwright/test';

test('interactive targets are at least 24px on small screens', async ({ page }) => {
  await page.goto('/en');
  const tooSmall = await page
    .getByRole('button')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return { label: node.textContent?.trim() ?? node.tagName, width: rect.width, height: rect.height };
        })
        .filter((target) => target.width > 0 && (target.width < 24 || target.height < 24)),
    );

  expect(tooSmall).toEqual([]);
});
```

---

## 8. Browser and console hygiene

### 8.1 The fixture that fails the run on console errors

```ts
// e2e/fixtures/console.ts
import { test as base, expect } from '@playwright/test';

type ConsoleMessage = { type: string; text: string; location?: { url: string; lineNumber: number } };

export const test = base.extend<{ consoleErrors: ConsoleMessage[]; pageErrors: string[] }>({
  consoleErrors: async ({ page }, use) => {
    const messages: ConsoleMessage[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error' || message.type() === 'warning') {
        messages.push({
          type: message.type(),
          text: message.text(),
          location: message.location(),
        });
      }
    });

    await use(messages);
  },

  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(errors);
  },
});

export { expect };
```

```ts
// e2e/fixtures/network.ts
import { test as base } from '@playwright/test';

type FailedRequest = { url: string; method: string; status: number; failure: string | null };

export const test = base.extend<{ failedRequests: FailedRequest[] }>({
  failedRequests: async ({ page }, use) => {
    const failures: FailedRequest[] = [];

    page.on('response', async (response) => {
      if (response.status() >= 400) {
        failures.push({
          url: response.url(),
          method: response.request().method(),
          status: response.status(),
          failure: null,
        });
      }
    });

    page.on('requestfailed', (request) => {
      failures.push({
        url: request.url(),
        method: request.method(),
        status: 0,
        failure: request.failure()?.errorText ?? 'unknown',
      });
    });

    await use(failures);
  },
});
```

```ts
// e2e/helpers/assertClean.ts
import { expect } from '@playwright/test';
import type { ConsoleMessage } from '../fixtures/console';
import type { FailedRequest } from '../fixtures/network';

/**
 * Ignore noise that is expected in a test environment and would otherwise mask a real
 * regression. Each entry must state why it is acceptable.
 */
const IGNORED_CONSOLE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /Failed to load resource.*favicon/i,
    reason: 'The test environment has no favicon route; it is not part of the application.',
  },
];

export function assertNoConsoleErrors(messages: ConsoleMessage[]) {
  const unexpected = messages.filter(
    (message) =>
      message.type === 'error' &&
      !IGNORED_CONSOLE_PATTERNS.some((ignored) => ignored.pattern.test(message.text)),
  );

  expect(
    unexpected.map((message) => `${message.text} (${message.location?.url ?? 'unknown'})`),
    'unexpected console errors',
  ).toEqual([]);
}

export function assertNoFailedRequests(failures: FailedRequest[], allowedStatuses: number[] = []) {
  const unexpected = failures.filter((failure) => !allowedStatuses.includes(failure.status));
  expect(
    unexpected.map((failure) => `${failure.method} ${failure.url} → ${failure.status} ${failure.failure ?? ''}`),
    'unexpected failed network requests',
  ).toEqual([]);
}
```

```ts
// e2e/checkout.spec.ts — the fixture usage
import { test as base, expect } from './fixtures/console';
import { test as networkTest } from './fixtures/network';
import { assertNoConsoleErrors, assertNoFailedRequests } from './helpers/assertClean';

test('the product page loads without console errors', async ({ page, consoleErrors, pageErrors }) => {
  await page.goto('/en/products/olive-running-shoe');
  await page.waitForLoadState('networkidle');

  assertNoConsoleErrors(consoleErrors);
  expect(pageErrors, 'uncaught page errors').toEqual([]);
});
```

Combining the console fixture with the network fixture in one spec requires merging the
extended `test` objects:

```ts
// e2e/fixtures/index.ts
import { test as consoleTest } from './console';
import { test as networkTest } from './network';

export const test = consoleTest.extend(networkTest);
export { expect } from '@playwright/test';
```

### 8.2 What each signal means

| Signal | Typical cause | Where it shows up |
| --- | --- | --- |
| Console error: "Hydration failed" | Server and client rendered different markup — usually a `Date.now()`, `Math.random()`, locale-dependent formatting, or `window` access during render | The React error overlay in dev; the console in production |
| Console error: "Text content does not match" | Same root cause as hydration | Console |
| Console error: "Each child in a list should have a unique key" | Missing or duplicated `key` in a `.map()` | Console |
| Console error: "Cannot update a component while rendering a different component" | A state update during render — move it into an effect | Console |
| Console error: unhandled promise rejection | An async call without a `catch` | Console + `pageerror` |
| Console warning: "Extra attributes from the server" | Invalid HTML nesting or a browser extension | Console |
| Failed request: 404 on a chunk | Stale build hash after a deploy, or a wrong import path | Network |
| Failed request: 500 from a route handler | A server error in an action or API route | Network |
| Failed request: 403 from Supabase | An RLS denial — expected in some tests, a bug in others | Network |
| Failed request: 401 | A missing or expired session | Network |

### 8.3 Hydration errors in particular

The single most common defect in this stack. Rules:

- Never render `Date.now()`, `new Date()`, `Math.random()`, or `Intl`-formatted output that
  differs between the server and the client during the first render.
- Never branch on `typeof window` during render.
- Use `suppressHydrationWarning` only for a genuinely unavoidable single-node difference
  (a formatted timestamp), never to silence a real mismatch.
- Render timestamps with a stable formatter and, if the value depends on the client clock,
  render it after mount in an effect.

```tsx
'use client';

import { useEffect, useState } from 'react';

export function RelativeTime({ isoDate }: { isoDate: string }) {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    setLabel(new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-1, 'day'));
  }, [isoDate]);

  // The server and the first client render agree (both empty), so no hydration mismatch.
  return <time dateTime={isoDate}>{label ?? ''}</time>;
}
```

---

## 9. Accessibility verification

Automated plus manual, both recorded:

1. **Automated:** the axe-core Playwright spec in §6.3 runs on every key route. `serious`
   and `critical` violations fail the run.
2. **Keyboard-only:** the spec in `references/accessibility-and-performance.md` §3.2 plus
   the manual walkthrough recorded in `templates/qa-checklist.md`.
3. **Screen reader:** one manual pass per archetype with a real screen reader, recording
   what was announced for the navigation, the form errors, and the cart confirmation.
4. **Contrast:** the unit test in `references/accessibility-and-performance.md` §2.14 checks
   the token pairs; a visual pass on the rendered pages confirms it in context.
5. **Reduced motion:** run once with the OS reduced-motion setting enabled and confirm no
   animation plays and no content is hidden.

---

## 10. Performance verification

| Check | Command | Threshold | Report as |
| --- | --- | --- | --- |
| Typecheck | `npm run typecheck` | 0 errors | pass / fail |
| Lint | `npm run lint` | 0 errors | pass / fail |
| Unit tests | `npm run test:unit` | all pass | pass / fail |
| Integration tests | `npm run test:integration` | all pass | pass / fail |
| Build | `npm run build` | exit 0 | pass / fail |
| E2E | `npm run test:e2e` | all pass | pass / fail |
| Axe | part of the E2E run | 0 serious/critical | pass / fail |
| Responsive | `npm run test:responsive` | no overflow at 6 widths | pass / fail |
| Lighthouse CI | `npx lhci autorun` | thresholds in `lighthouserc.js` | pass / fail |
| Bundle budget | `node scripts/check-bundle-budget.mjs` | ≤ 170 kB per route | pass / fail |
| Core Web Vitals (field) | `web-vitals` reporter | LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 | measured / not enough traffic yet |

A threshold check that could not run is reported as **not run**. It is never reported as a
pass, and it is never omitted from the report.

---

## 11. Security verification

| Check | Where | Evidence |
| --- | --- | --- |
| RLS enabled on every exposed table | Every migration | `select relname, relrowsecurity from pg_class ...` returns true for every table in `public` |
| The authz matrix passes | `references/authentication-and-rbac.md` | Each role × action pair tested against the running app |
| No secret in the repository | `references/application-security.md` | Secret scanner passes |
| Server Actions validate their input | Each action | `zod` schema rejects a malformed payload |
| Admin routes require an admin role | Each admin route | An integration test signs in as a normal user and gets 403 |
| No `dangerouslySetInnerHTML` with untrusted input | Codebase | Every usage is a known-safe case, documented inline |
| Rate limiting on auth and public forms | Middleware / route handlers | Documented and enabled |

Commands:

```bash
# RLS enabled on every table in the public schema
supabase db dump --data-only --schema public > /dev/null 2>&1
# run in the Supabase SQL editor:
#   select tablename, rowsecurity from pg_tables where schemaname = 'public';
# every row must show rowsecurity = true

# secrets in the working tree (the env template lists variable NAMES, so it is excluded)
git grep -nE "(sk_live_|pk_live_|SUPABASE_SERVICE_ROLE_KEY\s*=)" -- . ':!package-lock.json' ':!templates/env.example.template'
# expected: no matches
```

---

## 12. Type checking, linting, and building

```json
// package.json (scripts only)
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "test": "vitest run",
    "test:unit": "vitest run --project unit",
    "test:watch": "vitest",
    "test:integration": "vitest run --project integration",
    "test:e2e": "playwright test",
    "test:responsive": "playwright test --config=playwright.responsive.config.ts",
    "test:a11y": "playwright test e2e/a11y.spec.ts",
    "verify": "npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run test:e2e"
  }
}
```

```json
// tsconfig.json — strict mode, with the aliases the app uses
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

`strict: true` plus `noUncheckedIndexedAccess` is what makes an array access return
`T | undefined` — it is the cheapest way to prevent a whole class of runtime crashes.

Gates and their exact commands:

```bash
npm run typecheck    # must exit 0
npm run lint         # must exit 0 with no errors (warnings are reported)
npm run build        # must exit 0
```

`next lint` is deprecated in recent Next.js releases in favour of the ESLint CLI. Check the
official docs for the current recommendation and configure whichever form the installed
version supports; do not assume a specific flag combination without verifying it.

---

## 13. The REFINE loop

### 13.1 Defect categories

| Category | Typical symptom | Where it is caught | Fix direction |
| --- | --- | --- | --- |
| Layout mismatch | An element overlaps another, or a section does not fill its container | Visual snapshot, manual review | Fix the container and the spacing scale, not one offset value |
| Typography | Wrong font size, weight, line height, or a fallback flash | Visual snapshot, manual review | Fix the token, not the element |
| Spacing | Inconsistent gaps between repeated items | Manual review | Fix the spacing scale so the pattern applies everywhere |
| Responsiveness | Broken layout at one of the six widths | The overflow spec, the visual snapshots | Fix the breakpoint behaviour; never hide content with `overflow: hidden` |
| Overflow | A horizontal scrollbar on a page | The overflow spec | Find the offending element (the spec prints it) and fix its width |
| Animation problems | Jank, motion that ignores reduced motion, an animation that blocks input | Manual review, reduced-motion pass | Use the `MotionConfig` provider; animate transform and opacity only |
| Broken interaction | A button does nothing, a form does not submit, a drawer cannot be closed | E2E | Fix the handler; check the component is actually a `<button>` |
| Accessibility | Missing label, no focus ring, a trap that cannot be escaped, contrast too low | axe-core, keyboard spec, manual review | Fix in the component, not by disabling the rule |
| Console errors | Hydration mismatch, key warnings, unhandled rejections | The console fixture | Fix the root cause; never silence it with `console.error` filtering |
| Failed requests | 404 on an asset, 500 from an action, 401 on a protected page | The network fixture | Fix the URL, the handler, or the session handling |
| Data correctness | A price computed on the client, a total that does not match the sum of the lines | The unit test | Move the logic into the server-side module |
| Security | A policy that allows reading another user's row | The RLS integration test | Fix the policy; add the matching negative test |

### 13.2 The re-run rule

> After every fix round, re-run the **full** gate list, not only the checks that failed.

A fix to the pricing module can break a snapshot; a fix to the layout can break an axe rule;
a fix to a Server Action can break an integration test. The full list is:

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run test:integration
npm run build
npm run test:e2e
npm run test:responsive
```

Re-running only the failed check is how defects reach production. The gate list is also the
CI pipeline in `references/vercel-deployment.md`.

### 13.3 When the loop cannot close

If a defect cannot be fixed because it depends on something outside the code — a missing
payment credential, an unavailable third-party API, a design decision the user has not
made — then:

1. Write the defect down in the completion report with the exact reason.
2. Do not mark the affected acceptance criterion as passed.
3. Keep the code in a state that fails loudly rather than silently: if the credential is
   missing, the payment route returns a clear error message rather than pretending to
   succeed.

---

## 14. The READY phase: the honest completion report

The report is the deliverable of the whole loop. It is written in Markdown, saved as
`REPORT.md` in the project root, and it follows this structure. Copy the template from
`references/acceptance-criteria.md` §8 and fill it in.

```markdown
# Build report — <project name>

## Summary
One paragraph: what was built, the archetype it was classified as, and the overall state
(one of: complete / complete with known issues / partially complete / blocked).

## Implemented
Every implemented capability with a pointer to the file or route that implements it.

| Capability | Where |
| --- | --- |
| Product catalogue with server-computed pricing | `src/app/[locale]/shop/page.tsx`, `src/lib/pricing/calculate.ts` |
| Cart backed by a cookie id and an `order_items` table | `src/lib/cart/actions.ts` |
| Admin order management with audit logging | `src/app/[locale]/admin/orders/page.tsx` |

## Tested
Every check that ran, with the exact command and the exact result.

| Check | Command | Result |
| --- | --- | --- |
| Typecheck | `npm run typecheck` | Passed |
| Lint | `npm run lint` | Passed, 0 errors, 2 warnings |
| Unit tests | `npm run test:unit` | Passed, 41 tests |
| Integration tests | `npm run test:integration` | Passed, 9 tests |
| Build | `npm run build` | Passed, 14 routes |
| E2E | `npm run test:e2e` | Passed, 8 tests |
| Accessibility | `npm run test:a11y` | Passed, 0 serious/critical violations |
| Responsive | `npm run test:responsive` | Passed, 6 viewports |
| Lighthouse CI | `npx lhci autorun` | Passed, performance 0.94 |

## Unverified
Everything that could not be checked in this environment, with the reason and the command
a human should run.

- Core Web Vitals field data — no traffic yet. Check after 200+ sessions via the
  `web-vitals` reporter.
- Screen-reader pass — no screen reader available in this environment. Manual check
  required; see `templates/qa-checklist.md`.

## Missing external credentials
Every credential the project needs that was not available, and what it unlocks.

- `STRIPE_SECRET_KEY` — the checkout runs in a simulated mode and no real payment
  intent is created.
- `SUPABASE_PROJECT_URL` / `SUPABASE_SERVICE_ROLE_KEY` — the production database was not
  provisioned; the local stack was used for all verification.

## Known issues & limitations
Defects that remain, with severity and reproduction steps.

## Deployment status
Deployed, not deployed, or partially deployed. Include the URL when it exists. Never
describe an unverified deployment as live.

## Follow-ups
Work that is worth doing next, ordered by value.
```

### 14.1 The honesty rules

1. **Never claim a check passed when it did not run.** "Not run" and "failed" are different
   states and both appear in the report.
2. **Never describe a deployment as live without a verified URL.** If the deploy command was
   not run, the status is "not deployed" plus the exact command to deploy.
3. **Never imply the application is secure.** Say which checks ran (RLS tests, secret scan,
   authz matrix) and what they covered. A passing test suite is evidence about specific
   properties, not a guarantee.
4. **Never fabricate content.** If a page needs reviews and there are none, the page ships
   without reviews and the report says so.
5. **Leave a section empty rather than filling it with a claim.** An empty "Known issues"
   section means there are none — that is allowed. An empty "Deployed" section that implies
   success is not.
6. **Report counts, not adjectives.** "0 serious/critical axe violations on 8 routes" is
   evidence. "Looks accessible" is not.
7. **Include the exact command** for every check so the reader can reproduce it.

---

## 15. QA checklist artifact

`templates/qa-checklist.md` holds the recording sheets for:

- The per-viewport responsive review (§7.4)
- The keyboard walkthrough and screen-reader spot checks
- The axe violation log by impact
- The defect list with severity, route, viewport, and status
- The final sign-off that every row was reviewed

Fill it in as the checks run. An unfilled checklist is reported as unverified work, not as
a pass.
