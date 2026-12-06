# Vercel Deployment Reference

Environment strategy, the build-and-deploy flow, migration ordering in the pipeline,
post-deploy verification, and rollback — for a Next.js App Router application with Supabase.

Applies to: Vercel hosting, Next.js App Router, Supabase (Postgres/Auth/Storage), GitHub
Actions CI, Vercel CLI.

Sibling references (path is relative to the skill root):
`references/backend-architecture.md` (config and env validation),
`references/testing-and-quality-assurance.md` (the gate list this pipeline runs),
`references/acceptance-criteria.md` (the completion report's deployment section),
`templates/env.example.template` (the environment variable template).

> **This reference is a guide. A deployment is a separate, explicit step, and it
> is never performed by this skill.** The commands below are written to be run
> by someone who holds the credentials. Until a deployment has actually
> happened, the report says "documented, not executed" — never "deployed".
>
> A worked runbook with environment separation, secrets handling, backups,
> restore drills and rollback — including which rollbacks are possible and
> which are not — is in `docs/deployment.md` at the repository root.

---

## 1. The hard rule

> **Never fabricate a deployment.**

If the Vercel token, the project link, the Supabase credentials, or the domain are not
available in the current environment, then:

1. Prepare the configuration completely — `vercel.json`, the env template, the CI workflow,
   the migration script, the verification script.
2. Fill in `templates/env.example.template` with the real variable **names** and sanitised
   placeholder values.
3. Report the deployment status as **not deployed**, and list the exact manual steps, in
   order, with the exact commands.

The completion report must never contain a URL that was not returned by an actual deploy
command, and never say "deployed" or "live" about something that was only prepared.

---

## 2. Environments

### 2.1 The four environments

| Environment | Frontend | Database | Purpose |
| --- | --- | --- | --- |
| Local development | `npm run dev` | Supabase local stack (`supabase start`) | Fast iteration; migrations are reset freely |
| Local CI / pre-production | `next build && next start` | Supabase local stack or a staging project | Runs the full gate list exactly as production will |
| Preview (per pull request) | Vercel preview deployment | A shared preview database or an isolated branch database | Review before merge; must never touch production data |
| Production | Vercel production deployment | Supabase production project | The live site |

**The production database is a separate Supabase project from the development one.** A
shared database between local development and production is the single most dangerous
configuration mistake in this stack: a migration applied while testing, a seed script that
truncates a table, or an RLS test that deletes a row can destroy production data.

```bash
# two distinct Supabase projects, one for development, one for production
supabase projects list
supabase projects create --org-id <org-id> --db-password <generated-password> --region <region>
supabase link --project-ref <development-project-ref>
# ... work, migrate, test ...
supabase link --project-ref <production-project-ref>
```

### 2.2 Vercel environments

Vercel scopes environment variables to three targets: **Production**, **Preview**, and
**Development**. Each has its own value set. A variable set for Production is not visible
to a preview deployment unless it is marked as shared.

| Variable | Development (local) | Preview | Production | Notes |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Preview URL (auto) | Real domain | Drives `metadataBase`, canonical URLs, sitemap, robots |
| `NEXT_PUBLIC_SUPABASE_URL` | Local Supabase URL | Preview/staging project URL | Production project URL | Public by design; safe to expose |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Local anon key | Staging anon key | Production anon key | Public by design; protected by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Local service key | Staging service key | Production service key | **Secret.** Bypasses RLS. Never leaves the server |
| `DATABASE_URL` | Local connection string | Staging connection string | Production connection string | **Secret.** Used by migrations and scripts |
| `STRIPE_SECRET_KEY` | Test key | Test key | Live key | **Secret.** Use the test key everywhere except production |
| `STRIPE_WEBHOOK_SECRET` | Test webhook secret | Test webhook secret | Live webhook secret | **Secret.** Verifies webhook signatures |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Test publishable key | Test publishable key | Live publishable key | Public by design |
| `AUTH_SECRET` | Local secret | Preview secret | Production secret | **Secret.** Signs session cookies |
| `STORAGE_BUCKET` | `product-images` | `product-images` | `product-images` | Public bucket name |
| `WEBHOOK_URL` | Local tunnel URL | Preview tunnel URL | Production webhook URL | Where payment webhooks are delivered |
| `CRON_SECRET` | Local secret | Preview secret | Production secret | **Secret.** Authorises cron endpoints |
| `LOG_LEVEL` | `debug` | `info` | `info` | Not secret |

Rules:

- Anything prefixed `NEXT_PUBLIC_` is bundled into the client payload and is visible to
  every visitor. Never put a secret behind that prefix.
- Anything without the prefix is server-only. Verify by checking that no secret appears in
  the client bundle:

```bash
# after a production build, confirm no server-only variable leaked into the client bundle
grep -rl "SUPABASE_SERVICE_ROLE_KEY\|STRIPE_SECRET_KEY\|AUTH_SECRET" .next/static 2>/dev/null && echo "FAIL: a secret reached the client bundle" || echo "OK: no secrets in the client bundle"
```

### 2.3 Managing variables on Vercel

```bash
# install the CLI and authenticate (the login opens a browser — the user must complete it)
npm install --save-dev vercel
npx vercel --version
npx vercel login

# link the local directory to a Vercel project
npx vercel link
npx vercel link --yes --project <project-slug>

# pull the current environment variables into a local file for reference
npx vercel env pull .env.local
npx vercel env pull .env.production.local --environment=production
```

Add variables per environment:

```bash
# production only
npx vercel env add SUPABASE_SERVICE_ROLE_KEY production

# preview only
npx vercel env add SUPABASE_SERVICE_ROLE_KEY preview

# a variable available in every environment
npx vercel env add NEXT_PUBLIC_SITE_URL production
npx vercel env add NEXT_PUBLIC_SITE_URL preview

# read the current set without printing secret values
npx vercel env ls
```

In the Vercel dashboard, variables can also be added per environment, marked **Sensitive**
(so the value is write-only in the UI and in build logs) or **Encrypted**, and given a
**decryption** phase: *Build Time* (available during the build) or *Runtime* (available only
when the function runs). Use *Runtime* for `STRIPE_SECRET_KEY` and `DATABASE_URL` so a
build log can never leak them.

### 2.4 Environment variable discipline

- The repository contains **no** real secret. `.env`, `.env.local`, `.env.production.local`
  are git-ignored.
- `templates/env.example.template` is the single source of truth for the **variable names**
  and their purpose. It contains placeholder values, never real ones.
- The agent never pastes a secret into a source file, a comment, a test fixture, a
  screenshot, or the completion report. If a secret was exposed during the session, it is
  reported as **must be rotated** and the exposure location is named.
- Config is validated at boot, so a missing or malformed variable fails loudly at startup
  instead of producing a broken page. See `references/backend-architecture.md` for the
  validation pattern; the shape is:

```ts
// src/lib/env.ts
import { z } from 'zod';

const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, 'SUPABASE_SERVICE_ROLE_KEY is required on the server'),
  DATABASE_URL: z.string().url('DATABASE_URL must be a connection string'),
  AUTH_SECRET: z.string().min(16, 'AUTH_SECRET is too short'),
  CRON_SECRET: z.string().min(16, 'CRON_SECRET is too short'),
});

export const serverEnv = serverSchema.parse(process.env);
```

```ts
// src/lib/env.client.ts
import { z } from 'zod';

const clientSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
});

export const clientEnv = clientSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
```

- `zod` parsing a `process.env` object with `NEXT_PUBLIC_` keys fails at build time in
  Next.js, because those are inlined at build time. Keep the validation synchronous and
  free of `await`.

---

## 3. The build and deploy flow

### 3.1 Build locally first

Never deploy without a successful local production build. It catches type errors, missing
environment variables, and route errors that the dev server tolerates.

```bash
# install with the lockfile as it is
npm ci

# the full gate list from references/testing-and-quality-assurance.md
npm run typecheck
npm run lint
npm run test:unit
npm run build

# smoke-test the production build locally before deploying
npm run start
```

```bash
# Windows PowerShell equivalent
$ErrorActionPreference = 'Stop'
npm ci
if ($LASTEXITCODE -ne 0) { throw "npm ci failed" }
npm run typecheck
if ($LASTEXITCODE -ne 0) { throw "typecheck failed" }
npm run build
if ($LASTEXITCODE -ne 0) { throw "build failed" }
```

### 3.2 Preview deployments for review

```bash
# deploy the current branch as a preview
npx vercel --yes

# assign a stable preview alias per branch, so a review URL is stable
npx vercel alias set <preview-deployment-url> <alias>.preview.example.com

# remove the preview when the review is done
npx vercel rm <deployment-url>
```

A preview deployment uses the Preview environment variables. If the preview needs a
database, point it at a staging Supabase project — **never** the production one. A preview
that runs seed scripts or RLS integration tests against production data is unacceptable.

### 3.3 Production deployment

```bash
# deploy to production from a verified local state
npx vercel --prod

# list the deployments and their aliases
npx vercel ls

# inspect the production environment variables (names only)
npx vercel env ls --environment=production

# pull the production variables locally if a script needs them
npx vercel env pull .env.production.local --environment=production
```

With Git integration enabled, production deploys happen on merge to the main branch. The
GitHub Actions workflow in §4 remains the gate: it must pass before the merge.

### 3.4 `vercel.json`

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "installCommand": "npm ci",
  "outputDirectory": ".next",
  "regions": ["bom1"],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "X-Frame-Options", "value": "SAMEORIGIN" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
      ]
    },
    {
      "source": "/api/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "no-store" }]
    }
  ]
}
```

Security headers that the application sets itself (a Content-Security-Policy built from
`next.config.ts`) are listed in `references/application-security.md`. Do not duplicate a
header in both places with different values — the last one applied wins, and a duplicated
policy is a maintenance trap.

### 3.5 Custom domain, DNS, and SSL

```bash
# add a domain to the project
npx vercel domains add shop.example.com
```

Vercel prints the records to create at the DNS provider. Two options:

| Setup | DNS record | Result |
| --- | --- | --- |
| Subdomain (recommended) | `CNAME` to the Vercel target, or an `A` record to the Vercel anycast IPs | The apex domain stays with the existing provider; simpler to set up and to roll back |
| Apex domain | `ALIAS`/`ANAME` or `A` records at the registrar | Requires moving the domain's DNS to Vercel |

SSL is issued automatically by Vercel once DNS resolves. The certificate is provisioned
within minutes of the records propagating. Until then the domain shows a certificate error —
that is expected during propagation, not a configuration fault.

After the domain is live:

```bash
# verify the certificate and the redirect chain
curl -sI https://shop.example.com | Select-String -Pattern 'HTTP/|location:|strict-transport'
```

Set the production `NEXT_PUBLIC_SITE_URL` to the final domain **before** the production
deploy, or the canonical URLs, sitemap, and Open Graph URLs will point at the Vercel
hostname.

---

## 4. Migrations in the deployment pipeline

### 4.1 The ordering rule

> **Migrations run as a separate, explicit step BEFORE the new application version goes
> live. The application never migrates the database at request time.**

The reasons, each of which has caused a real outage:

- A request-time migration runs inside a request, under load, with no transactional
  boundary across the whole batch. A slow migration times out the request and the user sees
  an error.
- Two instances of the app can start simultaneously and both attempt the migration. One
  succeeds and one fails, or both partially apply.
- The migration is then coupled to the app version: rolling back the app leaves a
  migrated-but-incompatible schema behind.
- A failed migration at request time is discovered by users, not by CI.

**Backward-compatible migrations.** The database must be able to serve both the old and the
new application version during the deploy window. That means: add new columns as nullable
or with a default, add new tables instead of renaming, and split a destructive change into
two deploys — expand, then contract.

```sql
-- expand: safe to deploy while the old version is still running
alter table public.products add column if not exists care_instructions text;

-- contract: only in a later release, after the old code is fully retired
alter table public.products drop column if not exists legacy_notes;
```

### 4.2 Migration files

```text
supabase/migrations/
├── 20260101120000_create_profiles.sql
├── 20260101120100_create_products.sql
├── 20260101120200_enable_rls_products.sql
├── 20260101120300_create_orders.sql
└── 20260101120400_create_order_items.sql
```

Every migration file contains, in order:

1. `create table` / `alter table` statements
2. `alter table ... enable row level security`
3. The policies, each with a comment naming the role it applies to
4. Indexes on every column used in a `where`, `order`, or `join`
5. A `grant` statement if the table uses a role other than the defaults

```sql
-- supabase/migrations/20260101120300_create_orders.sql
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded')),
  subtotal_minor integer not null check (subtotal_minor >= 0),
  discount_minor integer not null default 0 check (discount_minor >= 0),
  tax_minor integer not null default 0 check (tax_minor >= 0),
  shipping_minor integer not null default 0 check (shipping_minor >= 0),
  total_minor integer not null check (total_minor >= 0),
  currency text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_id_idx on public.orders (user_id);
create index if not exists orders_created_at_idx on public.orders (created_at desc);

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
```

There is deliberately **no delete policy**: a user cannot delete their own order history.

### 4.3 Applying migrations

```bash
# link to the correct project, then apply every pending migration
supabase link --project-ref <project-ref> --password "$env:SUPABASE_DB_PASSWORD"
supabase db push --include-all

# dry run first — prints the statements without applying them
supabase db diff --schema public,auth

# inspect what is already applied
supabase migration list
```

`supabase db push` is the migration tool for this stack: it tracks applied migrations in
the `supabase_migrations` schema, applies only the pending ones in timestamp order, and
records each one.

### 4.4 GitHub Actions pipeline

```yaml
# .github/workflows/deploy.yml
name: deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  verify:
    name: verify
    runs-on: ubuntu-latest
    env:
      NEXT_PUBLIC_SITE_URL: https://shop.example.com
      NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
      NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
      SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}
      DATABASE_URL: ${{ secrets.DATABASE_URL }}
      AUTH_SECRET: ${{ secrets.AUTH_SECRET }}
    steps:
      - uses: actions/checkout@v7

      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Typecheck
        run: npm run typecheck

      - name: Lint
        run: npm run lint

      - name: Unit tests
        run: npm run test:unit

      - name: Build
        run: npm run build

> **Check the action majors before you copy this file.** `actions/checkout` and
> `actions/setup-node` move fast, and an old major keeps working while
> printing a deprecation warning on every run — the build stays green and
> nobody reads the warning. Look at the release page for each action to see the
> current major, and use a Node major that is still supported.

      - name: Install Supabase CLI
        run: |
          curl -LsSf https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.tar.gz \
            | tar -xz -C /usr/local/bin supabase

      - name: Apply migrations
        if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        env:
          SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}
        run: |
          supabase link --project-ref "${{ secrets.SUPABASE_PROJECT_REF }}" --password "$SUPABASE_DB_PASSWORD"
          supabase db push --include-all

      - name: Deploy to Vercel
        if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        run: npx vercel --prod --yes --token "${{ secrets.VERCEL_TOKEN }}"
        env:
          VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
          VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}

  verify-only:
    name: verify-only
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run test:unit
      - run: npm run build
```

The order in the `verify` job is the contract: **typecheck → lint → unit → build → migrate
→ deploy.** The migration step is between the build and the deploy, and it only runs on a
push to `main`.

The three GitHub secrets required are `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and
`VERCEL_PROJECT_ID`. Get the project values from the Vercel dashboard or from
`.vercel/project.json` after running `npx vercel link`.

```bash
# where the project id and org id come from
cat .vercel/project.json
```

### 4.5 Rollback

**Application rollback — fast and safe.** Vercel keeps every deployment. Promote the
previous one:

```bash
# list the deployments
npx vercel ls

# promote a specific deployment to production
npx vercel promote <deployment-url-or-id> --yes

# or roll back to the previous deployment directly
npx vercel rollback --yes
```

The rollback takes effect within seconds and does not touch the database. If the previous
deployment is incompatible with the migrated schema, the rollback is blocked — which is
exactly why migrations are backward-compatible.

**Database rollback — a forward fix, not a down migration.**

| Approach | When it is appropriate | Risk |
| --- | --- | --- |
| Down migration | Local development, where the data can be discarded | Low locally, high in production |
| Forward fix (a new migration) | Production, always | Requires a deploy |

Why down migrations are risky in production:

- Data is lost. A `drop column` in a down migration deletes real rows, and a typo in the
  down script is unrecoverable without a backup.
- The rollback is not atomic with the application rollback. The app rolls back in seconds;
  the schema rollback takes a maintenance window or a careful sequence.
- A down migration executed at the wrong moment (while the old app version is still
  serving traffic) breaks the running app.

The safe production procedure:

1. Roll the **application** back to the previous deployment.
2. Write a **new forward migration** that restores compatibility (re-add the dropped
   column, restore the data from a backup if needed).
3. Deploy and verify.

If data was actually lost, restore from a point-in-time recovery backup, not from a down
migration. Supabase projects include point-in-time recovery; the restore is a platform
operation and needs the user's authorisation.

---

## 5. Post-deploy verification

Deploying is not the same as working. Run these checks against the **deployed** URL and
record the results in the completion report.

```bash
# scripts/verify-deployment.mjs
const baseUrl = process.env.VERIFY_BASE_URL;

if (!baseUrl) {
  console.error('VERIFY_BASE_URL is not set. Nothing was verified.');
  process.exit(2);
}

const checks = [
  { name: 'home page', path: '/en', expectStatus: 200, expectText: 'Premium' },
  { name: 'catalogue', path: '/en/shop', expectStatus: 200, expectText: 'footwear' },
  { name: 'product detail', path: '/en/products/olive-running-shoe', expectStatus: 200, expectText: 'Olive running shoe' },
  { name: 'cart', path: '/en/cart', expectStatus: 200, expectText: 'Cart' },
  { name: 'login', path: '/en/login', expectStatus: 200, expectText: 'Sign in' },
  { name: 'sitemap', path: '/sitemap.xml', expectStatus: 200, expectText: '<urlset' },
  { name: 'robots', path: '/robots.txt', expectStatus: 200, expectText: 'Sitemap:' },
  { name: 'missing page', path: '/en/products/this-product-does-not-exist', expectStatus: 404 },
];

const failures = [];

for (const check of checks) {
  const url = new URL(check.path, baseUrl).toString();

  try {
    const response = await fetch(url, { redirect: 'follow' });
    const body = await response.text();

    const statusOk = response.status === check.expectStatus;
    const textOk = body.includes(check.expectText);

    if (!statusOk || !textOk) {
      failures.push(
        `${check.name}: expected status ${check.expectStatus} and text "${check.expectText}", got ${response.status} and ${textOk ? 'matching' : 'non-matching'} text`,
      );
    } else {
      console.log(`PASS  ${check.name} (${response.status})`);
    }
  } catch (error) {
    failures.push(`${check.name}: request failed — ${error.message}`);
  }
}

// Static assets must be served by the image optimiser or the static handler.
for (const asset of ['/favicon.ico', '/robots.txt']) {
  const url = new URL(asset, baseUrl).toString();
  const response = await fetch(url);
  if (!response.ok) failures.push(`asset ${asset} returned ${response.status}`);
  else console.log(`PASS  asset ${asset} (${response.status})`);
}

// Security headers must be present.
const headerResponse = await fetch(new URL('/en', baseUrl));
for (const header of ['x-content-type-options', 'x-frame-options', 'referrer-policy']) {
  if (!headerResponse.headers.has(header)) {
    failures.push(`missing security header: ${header}`);
  }
}

if (failures.length > 0) {
  console.error('\nDeployment verification FAILED:\n' + failures.map((line) => `  - ${line}`).join('\n'));
  process.exit(1);
}

console.log('\nDeployment verification passed.');
```

```bash
# Windows PowerShell
$env:VERIFY_BASE_URL = 'https://shop.example.com'
node scripts/verify-deployment.mjs
```

### 5.1 The manual checks the script cannot do

| Check | How | Evidence |
| --- | --- | --- |
| A real checkout in test mode | Place an order with the Stripe test card number and the test expiry | The order row exists, the payment intent succeeded, the webhook handler ran, the confirmation page shows the order |
| Admin sign-in | Sign in as the admin user, open the admin area, change a record | The change is persisted and appears in the audit log |
| Product images load | Open a product page on a phone-sized viewport | No broken images; the optimised image is served from the Vercel image CDN |
| Payment webhook | Trigger the provider's test webhook event | The handler returns 200 and the order status changes |
| Auth redirects | Sign out, then open `/en/account` | Redirected to the sign-in page; no account data is rendered |
| Cache behaviour | Load a product page twice and compare the `Cache-Control` header | Static pages are cached; `/api/*` is `no-store` |

### 5.2 Asset and image delivery

Vercel optimises images through its image CDN. Requirements:

- Use `next/image` with a remote `images.remotePatterns` entry for the storage host:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;
```

- `SUPABASE_SERVICE_ROLE_KEY` is never used to fetch an image publicly. Public buckets are
  read with the anon key or an unauthenticated request; private buckets are served through a
  signed URL generated server-side with a short expiry.
- A cached image that has been replaced at the same path keeps serving the old bytes.
  Replace the file with a new name (a content hash) rather than overwriting it.

### 5.3 Caching

| Route | Policy |
| --- | --- |
| Static marketing pages | Vercel's default immutable caching for hashed assets |
| `/api/*` | `no-store` |
| Cart, checkout, account | `no-store`, plus `Cache-Control: private, no-store` |
| Supabase Storage public images | Long-lived cache with the filename carrying a content hash |
| `sitemap.xml` | Regenerated on the deployment; revalidate hourly via `export const revalidate` |

```ts
// src/app/api/cart/route.ts
import { NextResponse } from 'next/server';

export async function GET() {
  const response = NextResponse.json(await readCart());
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
```

### 5.4 Cron jobs

```json
{
  "crons": [
    { "path": "/api/cron/abandoned-carts", "schedule": "0 * * * *" },
    { "path": "/api/cron/daily-report", "schedule": "15 3 * * *" }
  ]
}
```

- Every cron endpoint must verify the caller's authorisation. Vercel sends the
  `CRON_SECRET` as a bearer token when the environment variable is set:

```ts
// src/app/api/cron/abandoned-carts/route.ts
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const authorization = request.headers.get('authorization');
  const expected = `Bearer ${process.env.CRON_SECRET}`;

  if (!expected || authorization !== expected) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const released = await releaseAbandonedCarts();
  return NextResponse.json({ ok: true, released });
}
```

- Cron routes are excluded from the sitemap and from `robots.txt` crawling.
- The `schedule` field uses cron syntax on a UTC minute grid.

### 5.5 Edge middleware

- Middleware runs at the edge: it must be small, fast, and free of Node.js APIs and
  database calls.
- Use it for redirects, locale detection, and lightweight auth-presence checks — not for
  authorisation. A middleware check that only looks at a cookie's presence is a UX
  affordance, not a security control; the real check happens in the Server Component or
  Route Handler against the database with RLS.
- Match only the routes that need it. A middleware matcher that matches everything adds
  latency to every request:

```ts
// src/middleware.ts
import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api') || pathname.startsWith('/_next')) {
    return NextResponse.next();
  }

  // Locale redirect: the root goes to the default locale.
  if (pathname === '/') {
    return NextResponse.redirect(new URL('/en', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

### 5.6 Platform limits and data residency

| Consideration | Guidance |
| --- | --- |
| Environment variable count | Vercel limits how many variables a project may hold. Keep the set small and documented in `templates/env.example.template`; do not duplicate one value across several names |
| Variable size | Keep each value small. Never put a file's contents into a variable |
| Function duration | Long-running work (bulk imports, report generation) belongs in a background job or a queue, not in a request handler |
| Function size | Large dependencies in a Server Component bloat the function; keep heavy libraries in the route that uses them |
| Region | Pin the deployment region near the database: `regions` in `vercel.json`, or `supabase start --region` for the local stack |
| Data residency | If the business requires data to stay in a country, both the Supabase project and the Vercel region must be in that country. `bom1` is Mumbai, `sin1` is Singapore, `fra1` is Frankfurt |
| Sub-second routing | The Vercel Functions API limits request duration on the free tier. A slow route must move to a background job or an external service |

---

## 6. The deployment runbook

The ordered procedure for a release. Each step names the command and the check that
confirms it.

```text
1. Verify locally            npm ci && npm run typecheck && npm run lint && npm run test:unit && npm run build
2. Review the diff           the change under review, including the migration
3. Merge to main             the pull request is approved
4. CI runs                   typecheck → lint → unit → build → migrate → deploy
5. Migrations applied        supabase migration list shows every migration applied
6. Deployment created        npx vercel ls shows a new production deployment
7. Smoke test                node scripts/verify-deployment.mjs
8. Manual checks             checkout in test mode, admin sign-in, webhook
9. Record the result         in the completion report's Deployment status section
```

If step 4 fails at the migration step, the deploy does not happen: the old application
version keeps serving traffic and the database is untouched. That is the desired failure
mode.

If step 7 fails, roll the application back with `npx vercel rollback --yes` and investigate
against the previous version.

---

## 7. What to report

The deployment section of the completion report (template in
`references/acceptance-criteria.md` §8) contains:

```markdown
## Deployment status
Deployed to https://shop.example.com (production) on 2026-01-15.

- Migrations applied: 5 (20260101120000 through 20260101120400)
- Deployment verification script: passed, 9 checks
- Manual checkout in test mode: passed
- Admin sign-in: passed
- Payment webhook: not verified — no test webhook event was delivered in this session
```

When the deployment was not performed:

```markdown
## Deployment status
Not deployed. The Vercel token, the Supabase production project credentials, and the
domain are not available in this environment.

Prepared and ready to run:
1. `npx vercel link --yes --project <project-slug>`
2. `npx vercel env add <VARIABLE> production` for each variable in
   `templates/env.example.template`
3. `supabase link --project-ref <production-project-ref>` and `supabase db push --include-all`
4. `npx vercel --prod --yes`
5. `VERIFY_BASE_URL=https://shop.example.com node scripts/verify-deployment.mjs`
```

The second form is an honest and useful report. The forbidden form is a URL with no
deploy command behind it.
