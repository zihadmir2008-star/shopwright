# Backend Architecture

> **Skill:** `shopwright`
> **Stack:** Next.js App Router (current stable) | React (current stable) | TypeScript (strict) | Tailwind CSS (current stable) + shadcn/ui | Supabase (Postgres + Auth + Storage) | Zod | Vitest + Playwright + axe-core | Vercel

The executable backend spine. Load this before writing any Server Action, Route Handler, service, schema, or API route.

Related documents (relative to the skill root): `references/database-design.md`, `references/authentication-and-rbac.md`, `references/application-security.md`, `references/supabase-security-and-architecture.md`, `references/payment-integration.md`, `references/ecommerce-blueprint.md`, `references/testing-and-quality-assurance.md`, `templates/security-checklist.md`, `templates/admin-permissions-template.md`.

---

## 0. Non-negotiable rules

1. **No business logic in components.** Price computation, stock checks, permission checks, and order totals live in `src/server/services/*`. A component may *call* a service; it may never *contain* one.
2. **Every server boundary validates.** Server Actions, Route Handlers, webhook receivers, cron entries, and RPC calls parse input with Zod before touching data.
3. **Authorization is server-side, always.** Hiding a button is UX, not security -- see `references/authentication-and-rbac.md`.
4. **Never trust a client-supplied amount.** Recompute money server-side from authoritative DB rows -- see `references/payment-integration.md`.
5. **All database access goes through a narrow surface.** No scattered `supabase.from(...)` calls.
6. **No secrets in the client bundle.** Only `NEXT_PUBLIC_*` reaches the browser, and it must be non-sensitive.

---

## 1. Separation of concerns

Seven logical layers, each with one responsibility and a strict dependency direction: **layers call downward only**.

| Layer | Responsibility | Lives in |
|---|---|---|
| Public site | Marketing pages, catalog browsing, SEO content | `src/app/(storefront)` |
| Customer area | Authenticated self-service (orders, profile, addresses) | `src/app/(account)` |
| Admin app | Back-office for staff roles | `src/app/(admin)` |
| Backend services | Business rules, orchestration, transactions | `src/server/services` |
| Validation schemas | Zod schemas shared by server + client | `src/server/schemas` |
| Database | Postgres with RLS | Supabase Postgres |
| Storage | Product images, private documents | Supabase Storage |
| Third-party services | Payments, email, SMS, image processing | `src/server/adapters` |
| Shared components | Presentational only, no data fetching | `src/components` |
| Config | Typed env, feature flags | `src/lib/env.ts` |
| Tests | Unit, integration, e2e | `tests/` |

**Why this split matters.** The storefront, account area, and admin app have different threat models -- an admin query rendered on a customer page is a data leak, and separate route groups make that structurally impossible rather than merely discouraged. Services are testable without React, so Vitest runs them in milliseconds. Adapters isolate third-party APIs, so a provider API change touches exactly one file.

**Dependency direction:** `components -> server actions / route handlers -> services -> repositories -> Supabase`. A repository never imports a service. A service never imports a component. `src/lib/env.ts` imports nothing from `src/server`.

---

## 2. Folder tree

```
.
├── supabase/
│   ├── migrations/          # ordered *.sql migrations (see database-design.md)
│   ├── seed.sql             # local seed data only, never inside migrations
│   ├── config.toml
│   └── functions/           # Edge Functions (webhook receivers, workers)
├── public/                  # favicon.ico, images/ (static, versioned)
├── src/
│   ├── app/
│   │   ├── layout.tsx       # ROOT layout: html/body, fonts, global providers
│   │   ├── globals.css
│   │   ├── error.tsx        # root error boundary (client component)
│   │   ├── not-found.tsx
│   │   ├── (storefront)/    # PUBLIC - no auth required
│   │   │   ├── layout.tsx   # storefront chrome: header, mega-nav, footer
│   │   │   ├── page.tsx     # home
│   │   │   ├── products/page.tsx            # catalog: search, filter, sort, pagination
│   │   │   ├── products/[slug]/page.tsx     # product detail: variants, gallery, reviews
│   │   │   ├── categories/[slug]/page.tsx
│   │   │   ├── collections/[slug]/page.tsx
│   │   │   ├── pages/[slug]/page.tsx        # CMS pages
│   │   │   ├── cart/page.tsx
│   │   │   └── checkout/page.tsx
│   │   ├── (account)/       # AUTHENTICATED CUSTOMER
│   │   │   ├── layout.tsx   # account chrome + session guard
│   │   │   ├── login/ signup/ forgot-password/ reset-password/ verify-email/
│   │   │   ├── orders/page.tsx
│   │   │   ├── orders/[number]/page.tsx
│   │   │   ├── orders/[number]/return/page.tsx   # COD collection / failed payment
│   │   │   ├── account/profile/page.tsx
│   │   │   ├── account/addresses/page.tsx
│   │   │   ├── account/security/page.tsx
│   │   │   └── wishlist/page.tsx
│   │   ├── (admin)/         # STAFF ONLY
│   │   │   ├── layout.tsx   # admin shell: sidebar, role-aware nav
│   │   │   ├── loading.tsx
│   │   │   ├── error.tsx
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── products/ orders/ inventory/ customers/ content/
│   │   │   ├── marketing/coupons/ payments/ reviews/ reports/ settings/
│   │   ├── api/
│   │   │   ├── webhooks/payment/route.ts
│   │   │   ├── webhooks/provider/[provider]/route.ts
│   │   │   ├── cron/reconcile-payments/route.ts
│   │   │   ├── cron/abandoned-carts/route.ts
│   │   │   ├── public/products/route.ts
│   │   │   ├── public/availability/route.ts
│   │   │   ├── search/route.ts
│   │   │   ├── uploads/sign/route.ts
│   │   │   └── health/route.ts
│   │   └── robots.ts / sitemap.ts
│   ├── actions/             # Server Action entrypoints - THIN WRAPPERS ONLY
│   │   ├── cart.ts checkout.ts account.ts wishlist.ts reviews.ts
│   │   └── admin/products.ts admin/orders.ts admin/inventory.ts
│   │       admin/coupons.ts admin/content.ts admin/users.ts
│   ├── components/
│   │   ├── ui/              # shadcn/ui primitives (generated)
│   │   └── storefront/ account/ admin/ shared/   # presentational only
│   ├── server/
│   │   ├── services/        # BUSINESS LOGIC (pure-ish, testable)
│   │   │   ├── auth.service.ts catalog.service.ts cart.service.ts
│   │   │   ├── checkout.service.ts order.service.ts inventory.service.ts
│   │   │   ├── pricing.service.ts review.service.ts coupon.service.ts
│   │   │   └── cms.service.ts payment.service.ts notification.service.ts
│   │   ├── repositories/    # DATA ACCESS ONLY (no business rules)
│   │   │   └── products.repository.ts orders.repository.ts inventory.repository.ts
│   │   ├── adapters/        # THIRD-PARTY INTEGRATIONS
│   │   │   ├── payments/payment-provider.ts registry.ts
│   │   │   │   stripe.adapter.ts cod.adapter.ts
│   │   │   ├── email/  (resend.adapter.ts, console.adapter.ts)
│   │   │   └── sms/  storage/
│   │   ├── schemas/         # ZOD (shared client + server)
│   │   │   └── common.ts auth.ts catalog.ts cart.ts checkout.ts order.ts admin.ts
│   │   ├── auth/
│   │   │   ├── guards.ts    # requireUser, requirePermission, assertRole
│   │   │   ├── rbac.ts      # permission constants + matrix
│   │   │   └── session.ts
│   │   └── lib/
│   │       ├── supabase/server.ts client.ts admin.ts
│   │       └── errors.ts logger.ts rate-limit.ts cache.ts
│   │           pagination.ts money.ts http.ts jobs.ts
│   ├── lib/                # env.ts, utils.ts, constants.ts, format.ts
│   └── types/domain.ts
├── scripts/                # seed.ts, verify-env.ts
├── tests/                  # unit/, integration/, e2e/
├── .env.example
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.ts
```

### 2.1 Route groups and layout isolation

Route groups are **URL-invisible**: `(storefront)`, `(account)`, `(admin)` do not appear in the path.

| Rule | Reason |
|---|---|
| Each group has its **own `layout.tsx`** | Storefront gets the marketing header/footer; admin gets a dense sidebar with no public nav. A shared layout leaks admin chrome into the storefront. |
| **Admin group is a separate layout subtree** | `src/app/(admin)/layout.tsx` gates by role *before* any child renders. |
| Each group has its **own `error.tsx`** | An admin crash must not render the storefront error page, which may carry customer-facing copy. |
| **Never nest `(admin)` inside `(storefront)`** | Cross-group nesting re-introduces shared layouts. |
| Route groups do not affect the URL | `src/app/(admin)/orders/page.tsx` serves `/orders`, not `/admin/orders`. |

**Decision rule:** use a URL-visible `admin/` segment (`src/app/admin/`) when admin links must be stable and shareable; use the `(admin)` group when the admin app is mounted on a subdomain or path prefix. Pick one and apply it consistently -- never mix.

### 2.2 Layout-level guard

```tsx
// src/app/(admin)/layout.tsx
import { requirePermission } from '@/server/auth/guards';
import { Permission } from '@/server/auth/rbac';
import { AdminShell } from '@/components/admin/shell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePermission(Permission.ADMIN_ACCESS);
  return (
    <AdminShell actor={{ id: actor.user.id, displayName: actor.profile.display_name }}
                nav={buildAdminNav(actor.permissions)}>
      {children}
    </AdminShell>
  );
}
```

> The layout guard is a **usability** control. The real boundary is the per-action `requirePermission` call in `src/actions/admin/*.ts` and the per-handler guard in `src/app/api/**/route.ts`. Never rely on the layout alone.

---

## 3. Request lifecycle

Every mutation follows the same seven steps. Skipping one is the most common source of vulnerabilities in generated apps.

```
1. PARSE      -> coerce raw input into a typed shape (Zod .safeParse)
2. VALIDATE   -> enforce business rules not expressible in the schema
3. AUTHORIZE  -> authenticate, load actor, check permission + ownership
4. LOAD       -> fetch authoritative rows (prices, stock, tenant scope)
5. LOGIC      -> compute totals, apply state machine, evaluate coupons
6. PERSIST    -> write inside a transaction where multiple rows must agree
7. RESPOND    -> return a typed result; revalidate caches; log outcome
```

| Step | Rule | Common mistake |
|---|---|---|
| PARSE | Use `safeParse`, never `parse` at a boundary (`parse` throws a `ZodError` whose message leaks structure). | Letting a raw `FormData` object flow into a service. |
| VALIDATE | Schema = *shape*; service = *rules*. Stock ceilings, coupon stacking, and price overrides are rules. | Using `.refine()` for anything requiring a DB read. |
| AUTHORIZE | Always after parse. Auth before any DB read of protected data. | Checking permission *after* mutating state. |
| LOAD | Load the rows you will price from; use one consistent snapshot. | Trusting a `cart.total` the client echoed back. |
| LOGIC | Prefer pure functions -- `computeTotals(lines, discounts, taxRate)` is trivially unit-testable. | Embedding totals inside the DB write. |
| PERSIST | Multi-row writes -> one transaction (section 8). | Two writes where a failure leaves inconsistent state. |
| RESPOND | Return a typed result; revalidate only what changed. | Returning raw Supabase errors to the client. |

### 3.1 Server Action - annotated skeleton

```ts
// src/actions/cart.ts
'use server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { AddToCartSchema, type AddToCartInput } from '@/server/schemas/cart';
import { requireUser } from '@/server/auth/guards';
import { cartService } from '@/server/services/cart.service';
import { pricingService } from '@/server/services/pricing.service';
import { ValidationFailedError, type ActionResult } from '@/server/lib/errors';
import { logger } from '@/server/lib/logger';
import { cartCacheTag } from '@/server/lib/cache';

export async function addToCartAction(
  rawInput: unknown,
): Promise<ActionResult<{ itemCount: number; subtotalMinor: number }>> {
  const startedAt = performance.now();

  // 1. PARSE
  const parsed = AddToCartSchema.safeParse(rawInput);
  if (!parsed.success) {
    logger.warn('cart.add.rejected', {
      reason: 'schema',
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), code: i.code })),
    });
    return {
      ok: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Some fields are invalid.',
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
    };
  }
  const input: AddToCartInput = parsed.data;

  try {
    // 2. VALIDATE - rules needing a DB read cannot live in the schema
    const variant = await pricingService.assertPurchasable(input.variantId);
    if (!variant.isActive) {
      throw new ValidationFailedError('This option is no longer available.', {
        variantId: ['Unavailable'],
      });
    }

    // 3. AUTHORIZE - ownership is checked against the authenticated id,
    // never against an id supplied by the browser
    const actor = await requireUser();

    // 4. LOAD
    const cart = await cartService.getOrCreateOpenCart(actor.user.id);

    // 5. LOGIC
    const available = variant.availableQuantity;
    if (input.quantity > available) {
      throw new ValidationFailedError(`Only ${available} left in stock.`, {
        quantity: [`Maximum ${available}`],
      });
    }

    // 6. PERSIST
    await cartService.addItem({
      cartId: cart.id,
      customerId: actor.user.id,
      variantId: variant.id,
      quantity: input.quantity,
      unitPriceMinor: variant.priceMinor, // from the DB, never from the client
    });

    // 7. RESPOND
    revalidateTag(cartCacheTag(actor.user.id));
    logger.info('cart.add.ok', {
      cartId: cart.id, variantId: variant.id, quantity: input.quantity,
      durationMs: Math.round(performance.now() - startedAt),
    });
    return { ok: true, data: await cartService.getSummary(cart.id) };
  } catch (err) {
    return handleActionError(err, 'cart.add');
  }
}
```

### 3.2 Route Handler - annotated skeleton

```ts
// src/app/api/public/products/route.ts
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ListProductsQuerySchema } from '@/server/schemas/catalog';
import { catalogService } from '@/server/services/catalog.service';
import { toProblemJson } from '@/server/lib/http';
import { rateLimit } from '@/server/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  // 1. PARSE - query params are untrusted strings
  const url = new URL(request.url);
  const parsed = ListProductsQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return toProblemJson(400, 'VALIDATION_FAILED', 'Invalid query parameters.', {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    });
  }

  // 2. RATE LIMIT
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const limit = await rateLimit({ key: `products:${ip}`, limit: 120, windowSeconds: 60 });
  if (!limit.allowed) {
    return toProblemJson(429, 'RATE_LIMITED', 'Too many requests.', {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }

  try {
    // 3. AUTHORIZE - public route: no actor required
    // 4. LOAD + 5. LOGIC
    const page = await catalogService.listProducts(parsed.data);
    // 6/7. RESPOND
    return NextResponse.json(page, {
      status: 200,
      headers: { 'cache-control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch {
    return toProblemJson(500, 'INTERNAL_ERROR', 'Something went wrong.');
  }
}
```

---

## 4. Service layer

### 4.1 Rules

1. A service **owns the business rule**. If the answer to "what is the price of this order?" exists anywhere, it lives in `src/server/services/pricing.service.ts`.
2. A service **never imports React**, `next/cache`, `next/headers`, or `next/navigation`. It takes arguments and returns values.
3. A service **never returns a Supabase client**. It returns plain domain objects.
4. A service **never trusts its arguments**. Arguments arrive from the action; the service re-loads authoritative state.
5. A repository **contains no business rules** -- it maps a domain query to Supabase and back.
6. Services are **transaction-aware**: a method may be called inside a transaction opened by the action, or open its own.

### 4.2 Server Actions are thin wrappers

```ts
// src/actions/admin/products.ts
'use server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { CreateProductSchema } from '@/server/schemas/admin';
import { requirePermission } from '@/server/auth/guards';
import { Permission } from '@/server/auth/rbac';
import { productService } from '@/server/services/catalog.service';
import type { ActionResult } from '@/server/lib/errors';
import { logger } from '@/server/lib/logger';

export async function createProductAction(
  raw: unknown,
): Promise<ActionResult<{ id: string; slug: string }>> {
  const parsed = CreateProductSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Product data is invalid.',
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
    };
  }
  const actor = await requirePermission(Permission.PRODUCT_CREATE);
  const product = await productService.create(parsed.data, { createdBy: actor.user.id });

  revalidateTag('catalog');
  revalidatePath('/products');
  revalidatePath(`/products/${product.slug}`);

  logger.info('admin.product.created', { productId: product.id, actorId: actor.user.id });
  return { ok: true, data: { id: product.id, slug: product.slug } };
}
```

**Anti-pattern** -- a fat action with business rules inline:

```ts
// WRONG: pricing and permission logic inside the action
export async function createProductAction(raw: unknown) {
  const user = await getUser();
  if (!user) throw new Error('nope');
  const body = raw as any;
  const price = Number(body.price) * 100;
  if (price < 0) throw new Error('bad');
  await supabase.from('products').insert({ ...body, price_minor: price });
}
```

### 4.3 A pure service function

```ts
// src/server/services/pricing.service.ts
export interface PriceLine { variantId: string; quantity: number; unitPriceMinor: number; }

export interface PriceBreakdown {
  subtotalMinor: number; discountMinor: number; shippingMinor: number;
  taxMinor: number; totalMinor: number; currency: string;
}

export function computeTotals(
  lines: PriceLine[],
  opts: { discountMinor?: number; shippingMinor?: number; taxRateBasisPoints?: number; currency: string },
): PriceBreakdown {
  const subtotalMinor = lines.reduce((sum, l) => sum + l.unitPriceMinor * l.quantity, 0);
  const discountMinor = Math.min(Math.max(opts.discountMinor ?? 0, 0), subtotalMinor);
  const shippingMinor = Math.max(opts.shippingMinor ?? 0, 0);
  const taxableMinor = Math.max(subtotalMinor - discountMinor, 0);
  const taxMinor = Math.round((taxableMinor * (opts.taxRateBasisPoints ?? 0)) / 10_000);
  return {
    subtotalMinor, discountMinor, shippingMinor, taxMinor,
    totalMinor: taxableMinor + shippingMinor + taxMinor,
    currency: opts.currency,
  };
}
```

Pure, no I/O, exhaustively unit-testable. The **same function** is used by the checkout, order, and payment services -- one implementation, one behaviour.

### 4.4 Money rules

Store and compute money as **integer minor units** plus a **currency code**. Never use `Number`, `parseFloat`, or arithmetic on decimal strings for money. Parse decimal input with a strict regex (`/^\d+(\.\d{1,2})?$/`), convert to integer minor units, and format with `Intl.NumberFormat`. Round tax and shipping at a single documented point (the total line) and record the rounding basis in `store_settings`. Helpers live in `src/server/lib/money.ts`.

### 4.5 A date column is not a string

`node-postgres` returns a PostgreSQL `date`, `timestamp` and `timestamptz` as a
JavaScript `Date`. A `Date` is not renderable by React, and the failure arrives far
from its cause: the page renders `Objects are not valid as a React child (found:
[object Date])`, the route returns 500, and nothing in the message mentions the
database.

Serialise at the query, not at the component:

```sql
SELECT o.id, o.reference,
       o.placed_at::text AS placed_at,
       o.delivery_date::text AS delivery_date
  FROM orders o
 WHERE o.id = $1;
```

`::text` produces an ISO-8601 string that crosses the server boundary unchanged, and
the component formats it for display. Keep the cast in the query rather than in a
shared mapper, so a new column cannot be added to a `SELECT *` without someone
noticing that it arrives as a `Date`.

The same rule covers everything else the driver hands back as an object: `numeric`
arrives as a string, `int8` may arrive as a string, and `json` arrives already
parsed. Give each a deliberate type at the boundary rather than discovering what the
driver chose in a rendering error.

---

## 5. Validation with Zod

Schemas live in `src/server/schemas/<domain>.ts` and export **both** the schema and the inferred type. The same schema validates on the server and drives client-side form validation -- one definition, two call sites.

```ts
// src/server/schemas/cart.ts
import { z } from 'zod';

export const AddToCartSchema = z.object({
  variantId: z.string().uuid('Invalid product option.'),
  quantity: z.coerce.number().int().min(1).max(20),
});

export type AddToCartInput = z.infer<typeof AddToCartSchema>;

export const UpdateCartItemSchema = z.object({
  cartItemId: z.string().uuid(),
  quantity: z.coerce.number().int().min(0).max(20), // 0 removes the line
});
```

| Rule | Reason |
|---|---|
| Never `z.any()` / `z.unknown()` in an inbound schema | Defeats the purpose. If the shape is genuinely open, use a discriminated union. |
| Always bound numbers and strings | `z.string()` with no `.max()` is an unbounded input vector. |
| Prefer `.email()` over a manual regex | Handles IDN and edge cases. |
| `.strict()` on admin write schemas | Blocks mass assignment -- `references/application-security.md`. |
| Normalise before comparing | Emails: `.trim().toLowerCase()`. Slugs: lowercase + hyphen. |
| Reject `NaN` / `Infinity` | `z.number().finite()` wherever a float can appear. |
| Parse at the edge, once | The action guarantees the shape; the service does not re-parse. |

### 5.1 Typed errors

```ts
// src/server/lib/errors.ts
export type ErrorCode =
  | 'VALIDATION_FAILED' | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND'
  | 'CONFLICT' | 'OUT_OF_STOCK' | 'PAYMENT_FAILED' | 'RATE_LIMITED' | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly status: number,
    readonly fieldErrors?: Record<string, string[]>,
    readonly meta?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationFailedError extends AppError {
  constructor(message: string, fieldErrors?: Record<string, string[]>) {
    super('VALIDATION_FAILED', message, 400, fieldErrors);
  }
}
export class UnauthenticatedError extends AppError {
  constructor(message = 'You must be signed in.') { super('UNAUTHENTICATED', message, 401); }
}
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super('FORBIDDEN', message, 403);
  }
}
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') { super('NOT_FOUND', `${resource} was not found.`, 404); }
}
export class ConflictError extends AppError {
  constructor(message = 'This change conflicts with the current state.') {
    super('CONFLICT', message, 409);
  }
}
export class OutOfStockError extends AppError {
  constructor(sku: string, available: number) {
    super('OUT_OF_STOCK', `Only ${available} of ${sku} remain in stock.`, 409, undefined, { sku, available });
  }
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fieldErrors?: Record<string, string[]> } };

/** Convert an unknown throwable into a client-safe result. Never leaks a stack. */
export function toActionError(err: unknown): ActionResult<never> {
  if (err instanceof AppError) {
    return { ok: false, error: { code: err.code, message: err.message, fieldErrors: err.fieldErrors } };
  }
  return { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } };
}
```

### 5.2 Problem+JSON responses

```ts
// src/server/lib/http.ts
import { NextResponse } from 'next/server';

export function toProblemJson(
  status: number, code: string, detail: string, extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    { type: `https://example.com/problems/${code.toLowerCase()}`, title: code, status, detail, ...extra },
    { status, headers: { 'content-type': 'application/problem+json' } },
  );
}
```

Replace `example.com` with the project's real domain at generation time.

### 5.3 Error boundaries

Each route group gets its own `error.tsx` (a Client Component). Never render `error.message` verbatim; show a generic message, a `reset()` button, and the server-provided `error.digest` as a support reference. The root, admin, storefront, and account boundaries must each exist and each have group-appropriate copy. The account-area boundary must never reveal whether a resource exists to a user who lacks ownership.

---

## 6. Structured logging

```ts
// src/server/lib/logger.ts
type Level = 'debug' | 'info' | 'warn' | 'error';

const REDACT_KEYS = new Set([
  'password', 'currentpassword', 'newpassword', 'token', 'accesstoken', 'refreshtoken',
  'authorization', 'cookie', 'setcookie', 'secret', 'apikey', 'cardnumber', 'cvv', 'cvc',
  'otp', 'recoverycode', 'sessionid', 'access_token', 'refresh_token',
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return value;
}

function emit(level: Level, event: string, context: Record<string, unknown> = {}) {
  const payload = { ts: new Date().toISOString(), level, event, ...(redact(context) as Record<string, unknown>) };
  console[level === 'debug' ? 'log' : level](JSON.stringify(payload));
}

export const logger = {
  debug: (event: string, ctx?: Record<string, unknown>) => emit('debug', event, ctx),
  info: (event: string, ctx?: Record<string, unknown>) => emit('info', event, ctx),
  warn: (event: string, ctx?: Record<string, unknown>) => emit('warn', event, ctx),
  error: (event: string, ctx?: Record<string, unknown>) => emit('error', event, ctx),
};
```

**What to log:** auth outcomes (`auth.login`, `auth.login.failed` with `userId`, `emailDomain`, `ip`, `reason`); authorization denials (`authz.denied` with `actorId`, `permission`, `resourceId`); state transitions (`order.status_changed` with `from`, `to`); payments (`payment.webhook.received` with `paymentId`, `provider`, `providerRef`, `amountMinor`); stock (`inventory.adjusted` with `variantId`, `delta`, `reason`); rate-limit blocks; unexpected errors with a `correlationId`.

**Never log:** passwords or hashes, password-reset tokens, session/access/refresh tokens, OAuth codes, magic-link tokens, card numbers or CVV, full email addresses (log `emailDomain`), full addresses or phone numbers, raw request bodies from auth or payment endpoints, encryption keys, service-role keys, API secrets.

`redact()` is a second line of defence -- do not pass secrets to the logger in the first place.

---

## 7. Configuration and environment validation

Validation must **fail at boot**, not at the first request that needs the variable.

```ts
// src/lib/env.ts
import { z } from 'zod';

const serverSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url(),
  SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20), // server-only; never NEXT_PUBLIC_

  PAYMENT_PROVIDER: z.enum(['cod', 'stripe', 'sslcommerz', 'bkash', 'nagad', 'razorpay', 'paypal']),
  PAYMENT_WEBHOOK_SECRET: z.string().min(16).optional(),
  STRIPE_SECRET_KEY: z.string().startsWith('sk_').optional(),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().startsWith('pk_').optional(),

  EMAIL_PROVIDER: z.enum(['console', 'resend']).default('console'),
  RESEND_API_KEY: z.string().min(10).optional(),
  EMAIL_FROM: z.string().email().default('no-reply@example.com'),

  RATE_LIMIT_BACKEND: z.enum(['memory', 'upstash']).default('memory'),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  CRON_SECRET: z.string().min(16),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type ServerEnv = z.infer<typeof serverSchema>;

function loadEnv(): ServerEnv {
  const parsed = serverSchema.safeParse(process.env);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration. Fix the following before starting:\n${detail}\n` +
        'See .env.example for the required shape.',
    );
  }
  return parsed.data;
}

export const env = loadEnv();

/** Fail loudly if a server-only module is imported by a client component. */
export function assertServerOnly(name: string): void {
  if (typeof window !== 'undefined') {
    throw new Error(`Server-only module "${name}" was imported in a client component.`);
  }
}
```

**Environment discipline:** `.env.example` lists every variable with a comment describing its purpose and whether it is safe to expose -- no real values. `.env.local` is gitignored; `.env.production` lives in the host's secret store. Server-only variables must **not** carry the `NEXT_PUBLIC_` prefix. `NEXT_PUBLIC_*` values are inlined at build time, so changing one requires a rebuild. `scripts/verify-env.ts` runs this schema in CI and fails the build on a missing variable.

---

## 8. Transactions and concurrency control

### 8.1 When to wrap writes in a transaction

Wrap when **two or more rows must agree**: creating an order *and* decrementing stock *and* creating a payment record; applying a refund *and* restocking *and* writing an audit row; changing a role *and* revoking sessions; consuming a coupon *and* writing the order. A single-row read-modify-write protected by a conditional `UPDATE` does not need one.

### 8.2 Optimistic vs pessimistic

| | Optimistic | Pessimistic |
|---|---|---|
| Mechanism | Version column / conditional `UPDATE ... WHERE version = $expected` | `SELECT ... FOR UPDATE` |
| Use when | Contention is rare (profile edits, CMS content) | Contention is real and correctness is critical (stock, coupon usage) |
| Failure mode | `UPDATE` affects 0 rows -> retry or surface conflict | Requests serialise; throughput drops on locked rows |
| Guard | `CONFLICT` error, user-visible "someone else changed this" | Short `lock_timeout` so a stuck transaction fails fast |

### 8.3 Stock reservation with `SELECT ... FOR UPDATE`

Stock is the classic oversell bug. The rule: **lock the row, read the quantity, decide, write, commit.** The full function lives in `references/database-design.md`; the locking pattern is:

```sql
-- src/server/repositories/inventory.repository.ts (executed as a Postgres RPC)
CREATE OR REPLACE FUNCTION reserve_stock(
  p_variant_id uuid, p_quantity integer, p_order_id uuid
) RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  v_available integer;
BEGIN
  -- Lock the variant row for the duration of the transaction so two concurrent
  -- checkouts cannot both read the same available quantity.
  SELECT available_quantity INTO v_available
    FROM product_variants
   WHERE id = p_variant_id AND deleted_at IS NULL
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'variant_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_available < p_quantity THEN
    RAISE EXCEPTION 'insufficient_stock' USING ERRCODE = 'P0001',
      DETAIL = format('available=%s requested=%s', v_available, p_quantity);
  END IF;

  UPDATE product_variants
     SET available_quantity = available_quantity - p_quantity,
         reserved_quantity  = reserved_quantity + p_quantity,
         updated_at         = now()
   WHERE id = p_variant_id;

  INSERT INTO inventory_movements
    (variant_id, order_id, movement_type, quantity_delta, balance_after, created_at)
  VALUES
    (p_variant_id, p_order_id, 'reserve', -p_quantity, v_available - p_quantity, now());

  RETURN v_available - p_quantity;
END;
$$;
```

### 8.4 Idempotency keys

```sql
CREATE TABLE idempotency_keys (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key          text        NOT NULL,
  scope        text        NOT NULL,       -- e.g. 'checkout.create', 'payment.intent.create'
  request_hash text        NOT NULL,       -- sha256 of the canonical request body
  response     jsonb,                      -- stored response for replay
  status_code  integer,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  CONSTRAINT idempotency_keys_scope_key_key UNIQUE (scope, key)
);

CREATE INDEX idx_idempotency_keys_created_at ON idempotency_keys (created_at);
```

Usage: the client sends `Idempotency-Key: <uuid>` on non-idempotent POSTs (checkout, payment creation, refunds). The server computes `request_hash = sha256(canonical_json(body))`, then `INSERT ... ON CONFLICT (scope, key) DO NOTHING`. If the insert conflicts, a record already exists: a **different** `request_hash` means reject with `409` (the key was reused for a different payload); the **same** hash means replay the stored response with the same status code. On success, store the response body and status. Rows expire after 24 hours; a cleanup job deletes them. The implementation lives in `src/server/lib/idempotency.ts` and exposes `withIdempotency(scope, key, body, fn)`.

### 8.5 Deadlock avoidance

- **Lock rows in a deterministic order.** When an order touches several variants, sort the variant ids ascending and always lock in that order.
- **Keep transactions short.** No outbound HTTP inside a transaction -- create the payment intent *after* committing the order, using the order number as the idempotency key.
- **Set `lock_timeout`** so a contended row fails fast: `SET LOCAL lock_timeout = '3s';`
- **Retry on serialization failures.** Postgres `40001` (serialization failure) and `40P01` (deadlock detected) are retryable with exponential backoff, max 3 attempts.

---

## 9. API design conventions

**Resource naming.** Plural nouns for collections (`/api/public/products`, `/api/admin/orders`). **No verbs in paths** -- use the HTTP method. Nest at most one level, and only when the child cannot exist without the parent (`/api/orders/{orderId}/items`). Query parameters for filtering, sorting, and pagination; request bodies for mutations. Lowercase, hyphenated paths.

**Status codes.**

| Code | Use |
|---|---|
| `200` | Successful read or idempotent update |
| `201` | Resource created (include `Location`) |
| `204` | Successful delete, no body |
| `400` | Malformed body/query -- schema failure |
| `401` | Not authenticated / session expired |
| `403` | Authenticated but lacking permission or ownership |
| `404` | Not found **or** not visible to the caller (do not leak existence) |
| `409` | State conflict -- duplicate, insufficient stock, idempotency-key reuse |
| `422` | Semantically invalid but syntactically valid |
| `429` | Rate limited -- include `Retry-After` |
| `500` | Unexpected server error -- never leak internals |
| `502` / `503` | Upstream provider failure or circuit open |

**Pagination contract.** Request: `?limit=24&cursor=<opaque>&sort=newest&order=asc&status=paid&q=search`. Response:

```json
{
  "data": [],
  "page": { "limit": 24, "nextCursor": "eyJrIjoxNzIwMDAwMDAwMDAwLCJpIjoi...fQ", "hasMore": true, "totalCount": null }
}
```

`cursor` is an **opaque, base64url-encoded** token -- never a raw timestamp or id alone. `limit` is clamped to `[1, 100]`. `totalCount` is `null` for cursor pagination and a number for offset pagination. Encode/decode helpers live in `src/server/lib/pagination.ts`; the `sort` field is a **Zod enum allowlist** (never a free string interpolated into SQL).

**Error envelope.** Every API error uses the same shape so clients branch on `code`:

```json
{
  "error": { "code": "OUT_OF_STOCK", "message": "Only 2 of SKU-RED-42 remain in stock.",
             "fieldErrors": { "quantity": ["Maximum 2"] } },
  "requestId": "01JQ8X2M4K9P7Y3V"
}
```

`requestId` matches the `correlationId` in the server log, so a user-reported id maps to a log line.

**Versioning.** Public API lives under `/api/v1/...`. On an incompatible change, add `/api/v2/...` and keep `v1` alive for the documented sunset window. Internal admin APIs under `/api/admin/...` are **not** versioned -- they ship with the app that consumes them; move them to `/api/internal/` if a public consumer appears. Breaking change = removing/renaming a field, narrowing a type, changing an enum's meaning, or changing a status code for the same condition.

**Route table.**

| Method | Path | Auth | Permission | Purpose |
|---|---|---|---|---|
| GET | `/api/public/products` | none | - | Catalog listing (filters, sort, cursor) |
| GET | `/api/public/availability` | none | - | Live stock for a set of variant ids |
| GET | `/api/search` | none | - | Typeahead suggestions |
| POST | `/api/uploads/sign` | customer | `upload:create` | Issue a signed upload URL (private bucket) |
| GET | `/api/health` | none | - | Liveness probe (no dependency detail) |
| GET | `/api/account/me` | customer | - | Current profile + roles |
| GET | `/api/account/orders` | customer | - | The caller's own orders (RLS-scoped) |
| GET | `/api/admin/orders` | staff | `order:read` | All orders, filters + cursor |
| PATCH | `/api/admin/orders/{id}/status` | staff | `order:status` | Order status transition |
| POST | `/api/admin/refunds` | staff | `payment:refund` | Issue a refund (idempotent) |
| GET | `/api/admin/reports/sales` | staff | `report:read` | Aggregated sales figures |
| POST | `/api/webhooks/payment` | provider signature | - | Payment provider webhook |
| POST | `/api/webhooks/provider/{provider}` | provider signature | - | Generic provider webhook |
| GET | `/api/cron/reconcile-payments` | cron secret | - | Reconcile missed webhooks |
| GET | `/api/cron/abandoned-carts` | cron secret | - | Expire stale carts / re-stock reservations |

**Cron authentication.** Vercel cron sends `Authorization: Bearer <CRON_SECRET>`. Compare with a **timing-safe** equality check (`timingSafeEqual` from `node:crypto`, guarding on equal buffer length first) so the comparison does not leak the secret through response timing.

---

## 10. Rate limiting

| Algorithm | Behaviour | Use when |
|---|---|---|
| **Fixed window** | Counter per key per window; allows a 2x burst at the boundary | General API traffic; cheap and predictable |
| **Token bucket** | Tokens refill continuously; controlled bursts up to bucket size | Checkout, login, search -- bursty but bounded |
| **Sliding window / log** | Exact count over the trailing window; most storage | Low-volume, high-value endpoints (payments, password reset) |

For multi-instance production deployments use a shared store (e.g. Upstash Redis / Vercel KV) so limits are global rather than per-instance.

```ts
// src/server/lib/rate-limit.ts
export interface RateLimitResult {
  allowed: boolean; remaining: number; retryAfterSeconds: number;
}

export async function rateLimit(opts: {
  key: string; limit: number; windowSeconds: number;
}): Promise<RateLimitResult> {
  const { key, limit, windowSeconds } = opts;
  // Single atomic upsert so concurrent requests cannot observe a stale count.
  const { data, error } = await adminDb
    .from('rate_limit_counters')
    .upsert({ key, count: 1, window_start: new Date().toISOString() },
            { onConflict: 'key', ignoreDuplicates: false })
    .select('count, window_start')
    .maybeSingle();

  if (error || !data) {
    console.error(JSON.stringify({ level: 'error', event: 'ratelimit.error', key }));
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 }; // fail open, log loudly
  }

  const windowMs = windowSeconds * 1000;
  const elapsedMs = Date.now() - new Date(data.window_start).getTime();
  if (elapsedMs >= windowMs) {
    await adminDb.from('rate_limit_counters')
      .update({ count: 1, window_start: new Date().toISOString() }).eq('key', key);
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  const count = data.count ?? 1;
  if (count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil((windowMs - elapsedMs) / 1000) };
  }
  return { allowed: true, remaining: limit - count, retryAfterSeconds: 0 };
}

/** Build a stable, non-PII rate-limit key. */
export function rateLimitKey(...parts: (string | number | undefined | null)[]): string {
  return parts.filter((p) => p !== undefined && p !== null && p !== '').join(':');
}
```

**Limit table.**

| Endpoint / action | Limit | Window | Key |
|---|---|---|---|
| `POST /api/auth/login` | 5 | 60 s | IP + email hash |
| `POST /api/auth/signup` | 3 | 3600 s | IP |
| `POST /api/auth/forgot-password` | 3 | 3600 s | IP + email hash |
| `POST /api/auth/mfa/verify` | 5 | 300 s | user id |
| `POST /api/admin/login` | 5 | 60 s | IP + email hash |
| `POST /api/checkout` | 10 | 600 s | user id |
| `POST /api/payments/intent` | 10 | 600 s | user id |
| `POST /api/webhooks/payment` | 120 | 60 s | provider IP |
| `GET /api/public/products` | 120 | 60 s | IP |
| `GET /api/search` | 60 | 60 s | IP |
| `POST /api/uploads/sign` | 20 | 3600 s | user id |
| `GET /api/cron/*` | 6 | 60 s | cron secret |

**Where to apply it.** Route Handlers call `rateLimit()` at the top of the handler. Server Actions call it inside the action before any DB write. `src/middleware.ts` adds a coarse IP-based edge throttle -- cheap, per-instance, best-effort, and **not** the enforcement layer.

---

## 11. Caching and revalidation

| Mechanism | Scope | Use for |
|---|---|
| `fetch(..., { next: { revalidate, tags } })` | Data Cache | Remote HTTP fetches with tags |
| `unstable_cache(fn, keyParts, { tags, revalidate })` | Data Cache | Supabase queries and any non-fetch cached function |
| `revalidateTag(tag)` | On demand | Invalidate by tag after a write |
| `revalidatePath(path)` | On demand | Invalidate a specific route |
| `Cache-Control` / `s-maxage` | CDN | Edge caching of a route's HTML/JSON |

> The React/Next.js caching model changes between releases. **Verify the current API in the official Next.js documentation before use** (`nextjs.org/docs`); re-check these directives at implementation time.

Tag helpers live in `src/server/lib/cache.ts` and follow a naming convention: `catalog`, `product:<slug>`, `category:<slug>`, `cart:<userId>`, `settings`, `cms:<slug>`. Revalidate **after** the transaction commits, never inside it, and invalidate the **narrowest** tag set that covers the change.

**What NOT to cache:** cart contents, checkout state, and payment state (per-user, high-churn, correctness-critical); order and refund status (users need the truth immediately); anything that depends on the caller's permissions (cache poisoning); admin dashboards; one-time tokens, magic links, and signed URLs (a cached signed URL leaks access); anything derived from `getUser()` inside a shared cache (can leak one user's data to another).

**Rule:** if a response is user-specific it is not CDN-cacheable -- set `Cache-Control: private, no-store`.

---

## 12. Background jobs and deferred work

| Option | Fits | Latency | Ops burden | Notes |
|---|---|---|---|---|
| **Supabase Edge Functions** | Lightweight async work, webhook fan-out, scheduled via `pg_cron` | Seconds | Low | Same Postgres and Auth; Deno runtime. Best for DB-adjacent jobs |
| **Vercel Cron** | Fixed daily/hourly schedules (reports, cleanup, abandoned carts) | Up to 1 min | Lowest | Crons are HTTP GETs to a route; protect with `CRON_SECRET` |
| **In-DB queue + worker** | Ordered, retryable jobs that must not be lost | Seconds-minutes | Medium | A `jobs` table + a polling worker |
| **External queue** | High volume, complex retries, long jobs | Seconds | Higher | Adds a vendor and a network hop |
| **Inline in the request** | Only work that must complete before responding (< ~100 ms) | Immediate | None | Never for email, webhooks, or image processing |

```sql
CREATE TABLE background_jobs (
  id           bigserial PRIMARY KEY,
  job_type     text        NOT NULL,
  payload      jsonb       NOT NULL,
  status       text        NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'running', 'succeeded', 'failed', 'dead')),
  attempts     integer     NOT NULL DEFAULT 0,
  max_attempts integer     NOT NULL DEFAULT 5,
  run_at       timestamptz NOT NULL DEFAULT now(),
  last_error   text,
  locked_at    timestamptz,
  locked_by    text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_background_jobs_claimable
  ON background_jobs (run_at) WHERE status = 'pending';

CREATE INDEX idx_background_jobs_locked
  ON background_jobs (locked_by) WHERE status = 'running';
```

**Queue API.** `src/server/lib/jobs.ts` exposes `enqueueJob(jobType, payload, { runAt, maxAttempts })`. Job types: `send.order_confirmation_email`, `send.shipping_notification`, `process.product_image`, `reconcile.payment`, `expire.abandoned_cart`.

**Claiming safely** -- multiple workers must not run the same job. Claim with `SELECT id FROM background_jobs WHERE status = 'pending' AND run_at <= now() ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED`, then `UPDATE` the same row to `running` with `attempts = attempts + 1`, `locked_at = now()`, `locked_by = <worker id>`.

Retry: `attempts < max_attempts` means `status = 'pending'`, `run_at = now() + 2^attempts seconds` (with jitter). Otherwise `status = 'dead'` and alert.

**Placement rule:** order confirmation email, shipping notification, image processing, and cart expiry go to jobs. Payment webhook processing stays **inline** (must be fast and reliable; queueing risks missing the provider's retry window). Stock reservation at checkout stays **inline inside the DB transaction** (must be atomic with order creation). Receipt generation goes to a job.

---

## 13. Third-party integration adapters

**Rules.** One adapter per provider; business logic depends on the interface, never the SDK; every outbound call has a timeout; retries use exponential backoff with jitter and only for idempotent operations (or with an idempotency key); provider errors are mapped to domain errors so callers never see an SDK error type.

```ts
// src/server/adapters/http/provider-client.ts
export interface ProviderRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  idempotencyKey?: string;
}

export interface ProviderResponse<T = unknown> {
  status: number; ok: boolean; data: T; headers: Record<string, string>;
}

export class ProviderError extends Error {
  constructor(
    readonly provider: string,
    readonly status: number,
    message: string,
    readonly retryable: boolean,
    readonly raw?: unknown,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export class ProviderTimeoutError extends Error {
  constructor(readonly provider: string, readonly timeoutMs: number) {
    super(`${provider} did not respond within ${timeoutMs}ms`);
    this.name = 'ProviderTimeoutError';
  }
}
```

**Call policy.** `src/server/adapters/http/fetch-with-policy.ts` wraps `fetch` with an `AbortController` timeout (10 s default), sets `cache: 'no-store'`, sends `content-type`/`accept: application/json`, and forwards an `idempotency-key` header when present. It classifies `429` and `5xx` as **retryable** and other `4xx` as caller errors, maps `AbortError` to `ProviderTimeoutError`, and always clears the timer in a `finally` block. `withRetry(fn, { attempts: 3, baseDelayMs: 250 })` retries only retryable errors with exponential backoff and full jitter.

**Circuit breaker.** Track consecutive failures per provider; after a threshold (5 by default) open the circuit and fail fast with a domain error for a cooldown (30 seconds), then allow one trial request through. Apply it to *optional* dependencies (email, analytics, image CDN, recommendations) where failure degrades quality but the request can still succeed. Do **not** apply it to payment creation: a failed payment must surface to the user, and a breaker that silently short-circuits it produces confusing failures. For payments use retries with idempotency keys and let the error propagate.

**Registry** -- one place that knows which adapters exist:

```ts
// src/server/adapters/registry.ts
export interface Registry<T> {
  get(name: string): T | undefined;
  require(name: string): T;
}

export function createRegistry<T extends { name: string }>(entries: T[]): Registry<T> {
  const map = new Map(entries.map((e) => [e.name, e]));
  return {
    get: (name) => map.get(name),
    require: (name) => {
      const found = map.get(name);
      if (!found) throw new Error(`No adapter registered for "${name}"`);
      return found;
    },
  };
}
```

---

## 14. File storage architecture

| Bucket | Visibility | Contents | Access |
|---|---|---|---|
| `product-images` | Public | Product photos, category banners, CMS images | Public read URL; upload via signed URL, admin only |
| `private-documents` | **Private** | Invoices, order attachments, refund evidence, KYC docs | Signed URL, short lifetime, generated per request |
| `avatars` | Public | Customer profile images | Public read, sanitised upload |
| `user-uploads` | **Private** | Customer-submitted photos (returns, disputes) | Signed URL, ownership-checked |

> "Public" means *readable by anyone with the URL*, not *uploadable by anyone*. Writes are always policy-controlled.

**Upload flow.** Use the signed-upload-URL pattern so file bytes never pass through the Next.js server:

```ts
// src/app/api/uploads/sign/route.ts (sketch)
export async function POST(request: Request) {
  const actor = await requirePermission(Permission.UPLOAD_CREATE);
  const body = SignUploadSchema.safeParse(await request.json());
  if (!body.success) return toProblemJson(400, 'VALIDATION_FAILED', 'Invalid upload request.');

  const { bucket, folder, fileName, sizeBytes } = body.data;
  // Bucket allowlist -- the client never chooses the bucket.
  if (!ALLOWED_UPLOAD_BUCKETS.has(bucket)) {
    return toProblemJson(400, 'INVALID_BUCKET', 'Unsupported upload target.');
  }
  if (sizeBytes > MAX_UPLOAD_BYTES) {
    return toProblemJson(413, 'FILE_TOO_LARGE', 'File exceeds the maximum allowed size.');
  }
  // Path is server-generated: the client never controls the full path.
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80);
  const path = `${folder}/${actor.user.id}/${crypto.randomUUID()}-${safeName}`;

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(bucket).createSignedUploadUrl(path);
  if (error) return toProblemJson(500, 'UPLOAD_INIT_FAILED', 'Could not initialise the upload.');

  return NextResponse.json({ token: data.token, path, bucket, expiresInSeconds: 3600 });
}
```

After the client uploads directly to Storage, the app records the **path** (never the signed URL):

```ts
await adminDb.from('product_images').insert({
  product_id: productId,
  storage_path: path,        // store the PATH, not the signed URL
  bucket,
  sort_order: nextSortOrder,
});
```

**Reading private files** -- always re-check ownership/permission *before* signing, then call `admin.storage.from('private-documents').createSignedUrl(path, expiresInSeconds)`. Lifetime: **300 seconds** for documents, **60 seconds** for invoices viewed inline. Never make a private bucket file public "temporarily".

**Image pipeline.** Upload original -> enqueue `process.product_image` -> worker re-encodes to a safe format (strips EXIF, re-encodes pixels to defeat polyglot payloads), generates derivatives, writes them to `product-images`, updates `product_images` with dimensions and derivative paths -> serve via Next.js `<Image>`.

---

## 15. Implementation checklist

- [ ] `src/lib/env.ts` validates the environment and throws at boot on a missing variable.
- [ ] Every Server Action and Route Handler parses input with Zod before any DB access.
- [ ] Every admin action calls `requirePermission(...)` before doing work.
- [ ] No business rule lives in a `.tsx` file.
- [ ] Money is stored and computed in integer minor units; no float arithmetic on money.
- [ ] Stock is decremented inside a transaction with a row lock.
- [ ] Checkout recomputes totals server-side and compares them to the payment intent amount.
- [ ] Webhook handlers verify signatures against the **raw** body and are idempotent.
- [ ] API responses use one consistent error envelope with a `requestId`.
- [ ] Pagination uses an allowlisted sort enum and a clamped limit.
- [ ] Rate limits exist on auth, checkout, payment, search, and upload paths.
- [ ] Cached responses are never user-specific.
- [ ] `revalidateTag` is called after commits, for affected tags only.
- [ ] All outbound provider calls have a timeout; retries only hit idempotent operations.
- [ ] Secrets appear only in `.env.local` / host secret store; `.env.example` has no values.
- [ ] Logs contain no passwords, tokens, card data, or full PII.

Next: `references/database-design.md` for the schema, `references/authentication-and-rbac.md` for the guards referenced above, and `references/application-security.md` for the ASVS mapping these controls must satisfy.

---

## 16. Monorepos and shared packages

A skill that produces several applications — or an acceptance run that builds one
application per industry — hits the same three traps every time.

### 16.1 `turbopack.root` must be the workspace root

Next.js resolves modules inside `turbopack.root`. When dependencies are hoisted to a
workspace root but the app lives in `apps/<name>/`, the app's own directory becomes
the resolution root and every hoisted package is "not found":

```
Module not found: Can't resolve 'react'
Module not found: Can't resolve '@acme/db-core'
```

The packages are installed. They are simply above the root Turbopack is allowed to
look in.

```ts
// next.config.ts — inside apps/<name>/
import path from 'node:path';
const workspaceRoot = path.resolve(process.cwd(), '..', '..');

export default {
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
};
```

Verify it with a **production build**, not a dev server: the dev server resolves
more generously and hides the problem until the release build.

### 16.2 Do not register the Tailwind loader twice

With Turbopack, the Tailwind loader belongs in `next.config.ts`:

```ts
turbopack: { rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } } }
```

Adding a `postcss.config.mjs` that registers `@tailwindcss/turbopack` as a PostCSS
plugin as well runs the CSS pipeline twice and crashes the build inside the loader's
child process:

```
Failed to write app endpoint /page
- [project]/apps/<name>/src/app/globals.css.css [app-client] (css)
- creating new process
- Node.js process exited with exit code: 0
- reading packet length
- unexpected end of file
```

The "exit code: 0" is the misleading part — the child process succeeded and the pipe
closed early.

### 16.3 Extract the shared data layer before you clone the app

When the same access layer is copied into every application, every bug becomes a
five-way bug and every fix is a five-way fix. Put the shared parts in one package
and let the applications depend on it:

```
packages/db-core/     the access layer: withDb, query, queryOne, migrate
packages/app-core/    sessions, HTTP helpers, rate limiting, money, artwork
apps/<industry>/      its own routes, design system, migrations and tests
```

Keep the shared package small and boring: a transaction wrapper, a role allowlist,
a migration runner. Everything that is *domain* — table names, policies, routes,
design tokens — stays in the application that owns it. The parts that differ per
application (the database name, the role names) are constructor arguments, not
globals.

### 16.4 One shared package is also what makes the acceptance run cheap

With a shared data layer, building the second application is a matter of writing its
migration, its service layer and its pages. Without one, every application
reimplements the transaction wrapper, the session handling and the money helpers —
and each reimplementation is a place where a subtle RLS bug can hide.
