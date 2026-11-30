# Supabase Security and Architecture

Supabase gives you Postgres, Auth and Storage in one place. It also gives you a
**false sense of safety** if you enable Row Level Security and stop. This document is
the part you cannot skip.

**Everything here applies to any hosted Postgres with RLS — the concepts transfer
directly.** The SQL, roles and CLI are Supabase-specific.

> **Verify current behaviour.** The Supabase CLI, the JS SDK and the dashboard change
> regularly. Install the latest stable release, pin it, and confirm each command and
> function against the official documentation before you rely on it.

---

## 1. The model in one paragraph

Supabase exposes your database over PostgREST (a REST interface generated from your
schema), the Realtime websocket, and Storage. Every client request arrives with one
of three **roles**: `anon` (the public key), `authenticated` (a signed-in user's
token), or `service_role` (the admin key). **Row Level Security policies decide what
each role may see.** The `service_role` key **bypasses RLS entirely** — it is the
database equivalent of root.

---

## 2. Project layout

```
supabase/
  config.toml              # local project configuration
  migrations/              # ordered SQL migrations — the source of truth
    20260101000000_initial_schema.sql
    20260102000000_rls_policies.sql
  seed.sql                 # local development seed data
  tests/                   # database tests (pgTAP or your own harness)
```

```bash
supabase start           # start local Postgres, Auth and Storage
supabase stop
supabase status

supabase db reset        # drop, re-apply every migration, reload seed.sql
supabase db diff -f supabase/migrations/new.sql   # generate a migration from local changes
supabase db push         # apply migrations to the linked remote project
supabase db lint         # security linter for your schema
```

**Local vs remote are different databases.** A local `db reset` never touches the
linked remote project. Verify with `supabase status` before any destructive command.

---

## 3. RLS fundamentals

### 3.1 Enable it everywhere

```sql
alter table public.products enable row level security;
alter table public.orders enable row level security;
-- every table that the browser can reach
```

**Two failure modes, both serious:**

| State | Result |
|---|---|
| RLS **enabled**, no policies | Everyone is denied — including your own frontend. The app breaks with a permission error. |
| RLS **disabled** | Everyone is allowed. Your database is a public write API. |

Enabling RLS does **not** create correct policies. You must write every policy
explicitly, deliberately, one table at a time.

### 3.2 The three client roles

| Client | Key | RLS applies? | Use for |
|---|---|---|---|
| Browser / public | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public reads, signed-in reads/writes |
| Server, user-scoped | anon key + the user's access token | Yes | Anything that must respect the caller's permissions |
| Server, service role | `SUPABASE_SERVICE_ROLE_KEY` | **No** | Migrations, admin jobs, webhooks that act on behalf of the system |

The service-role key bypasses RLS. Any code path using it must enforce its own
authorization. This is the single most common way a Supabase app leaks data.

### 3.3 Policy anatomy

```sql
create policy "products are publicly readable"
on public.products
for select
to anon, authenticated
using (
  status = 'active'
  and published_at is not null
  and deleted_at is null
);
```

- `for` — `select` | `insert` | `update` | `delete` | `all`.
- `to` — which roles the policy applies to.
- `using` — the row filter for **reading** and, for `update`/`delete`, which rows the
  statement may target.
- `with check` — the row filter for the **rows being written**.

**`using` alone is not enough for writes.** A policy with `using` but no `with check`
lets a user update a row they could see but should not have been able to write — and
lets them write values that violate your intent.

```sql
-- Insufficient: any authenticated user can insert any row with any owner_id.
create policy "authenticated can create products"
on public.products for insert to authenticated using (true);

-- Correct: they may only insert rows they own.
create policy "authenticated can create own products"
on public.products for insert to authenticated
with check (owner_id = auth.uid());
```

### 3.4 PERMISSIVE vs RESTRICTIVE

Postgres combines **permissive** policies with OR, and **restrictive** policies with
AND. Default is permissive.

- Use permissive policies for the normal "what can each role do" rules.
- Use a restrictive policy to add a global condition, such as "every row must have a
  non-null tenant_id":

```sql
create policy "tenant required"
on public.products as restrictive
for all to authenticated
using (tenant_id is not null)
with check (tenant_id is not null);
```

### 3.5 The helper function

```sql
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and r.key in ('owner', 'super_admin', 'admin')
  );
$$;
```

`security definer` runs the function with the owner's privileges, which is what lets
it read `user_roles` even when the caller's own role cannot. **That also makes it
dangerous:** pin `search_path` (as above) so an attacker cannot shadow the function
with a malicious one in another schema, and never let it accept a user id argument —
always use `auth.uid()` internally.

---

## 4. Policy patterns

### 4.1 Public catalogue reads

```sql
create policy "active products are public"
on public.products for select to anon, authenticated
using (status = 'active' and deleted_at is null);

create policy "active categories are public"
on public.categories for select to anon, authenticated
using (is_visible = true);
```

### 4.2 Owners write their own rows

```sql
create policy "staff manage products"
on public.products for all to authenticated
using (public.is_staff())
with check (public.is_staff());
```

### 4.3 Customers read their own orders

```sql
create policy "customers read own orders"
on public.orders for select to authenticated
using (user_id = auth.uid() or public.is_staff());

create policy "customers read own order items"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = auth.uid() or public.is_staff())
  )
);
```

### 4.4 Customers cannot write orders directly

```sql
-- No INSERT policy on public.orders at all.
-- Orders are created only by a SECURITY DEFINER function called from a Server Action,
-- which validates the cart, prices it server-side, and writes the rows.
```

This is an important pattern: **orders are created through a controlled function, not
by direct table insert.** The function is `security definer`, validates the cart,
computes the totals, and inserts the order. The browser never inserts into `orders`.

```sql
create or replace function public.place_order(
  p_cart_id uuid,
  p_shipping_address jsonb,
  p_idempotency_key text
) returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
begin
  -- authorization + validation happen here
  if not exists (
    select 1 from public.carts c
    where c.id = p_cart_id
      and (c.user_id = auth.uid() or c.session_id = current_setting('request.headers', true)::json->>'x-session-id')
  ) then
    raise exception 'cart not found';
  end if;

  insert into public.orders (user_id, idempotency_key, ...)
  select ..., p_idempotency_key, ...
  from public.cart_items ci
  join public.product_variants pv on pv.id = ci.variant_id
  group by ...;

  return v_order;
end;
$$;
```

### 4.5 Deny anonymous writes by default

If you have no `insert`/`update`/`delete` policy for `anon`, anonymous users cannot
write. **That is the desired default.** Do not add a blanket
`for insert to anon using (true)` "to make it work" — you will be publishing a write
API.

### 4.6 Policy coverage checklist

For every table, decide and write down:

| Table | anon read | auth read | auth write | staff write | service role |
|---|---|---|---|---|---|
| products | active only | active only | ✗ | ✓ | ✓ |
| categories | visible only | visible only | ✗ | ✓ | ✓ |
| variants | via product | via product | ✗ | ✓ | ✓ |
| orders | ✗ | own only | ✗ | ✓ | ✓ |
| order_items | ✗ | own order's only | ✗ | ✓ | ✓ |
| payments | ✗ | own order's only | ✗ | ✓ | ✓ |
| addresses | ✗ | own only | own only | ✓ | ✓ |
| profiles | ✗ | own only | own limited | ✓ | ✓ |
| roles / permissions | ✗ | ✗ | ✗ | ✓ | ✓ |
| audit_logs | ✗ | ✗ | ✗ | ✓ (read) | ✓ |
| inventory | ✗ | ✗ | ✗ | ✓ | ✓ |

---

## 5. Auth schema

`auth.users` is the provider's table. **Do not put application data in it and do not
write RLS policies against it directly** — its shape is the provider's to change, and
it is not readable by the `authenticated` role by default.

Use a `public.profiles` table with a foreign key, and populate it with a trigger:

```sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
```

`on conflict do nothing` handles the race where the application also tries to create
the profile. Apply RLS to `profiles` too.

---

## 6. Storage

### 6.1 Buckets

| Bucket | Public? | Contents | Write policy |
|---|---|---|---|
| `product-images` | Public read | Product and category media | Staff only |
| `site-assets` | Public read | Logos, banners, editorial images | Staff only |
| `private-documents` | **Private** | Invoices, order documents, ID checks | Staff only, read via signed URL |

### 6.2 Policies

```sql
-- Public read on product images
create policy "public read product images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'product-images');

-- Staff write, with a path convention the policy can enforce
create policy "staff upload product images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and public.is_staff()
  and (storage.foldername(name))[1] = 'products'
);
```

### 6.3 Signed URLs

Never make a sensitive bucket public. Generate a short-lived signed URL server-side,
after an authorization check:

```ts
export async function createSignedDocumentUrl(path: string, userId: string) {
  const supabase = await createServiceClient();

  // Authorize first.
  const { data: order } = await supabase
    .from('orders')
    .select('id')
    .eq('id', path.split('/')[1])
    .eq('user_id', userId)
    .maybeSingle();

  if (!order) throw new Error('Not found.');

  const { data, error } = await supabase.storage
    .from('private-documents')
    .createSignedUrl(path, 60, { download: false });

  if (error) throw new Error('Could not create a download link.');
  return data.signedUrl;
}
```

Lifetime: 60 seconds for downloads. Never longer than the user session.

### 6.4 Upload path safety

Build the path server-side from a UUID. Never from the client's filename:

```ts
const ext = detected.ext;              // sniffed, not from file.name
const path = `products/${crypto.randomUUID()}.${ext}`;
```

A filename like `../../../etc/passwd` must never reach the storage path.

---

## 7. Service-role key handling

```ts
// src/server/supabase/service.ts
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/env';

export function createServiceClient() {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
```

Rules:

1. `import 'server-only'` at the top of the module — it throws if the file is ever
   imported into a client bundle.
2. Never prefix it with `NEXT_PUBLIC_`.
3. Never pass it to a client component, even as a prop.
4. Every service-role call site must perform its own authorization. RLS will not.
5. Guard against accidental client usage in CI:

```bash
grep -rn "createServiceClient\|SUPABASE_SERVICE_ROLE_KEY" src/ \
  | grep -v "src/server/" \
  && { echo "Service-role usage outside src/server/"; exit 1; }
```

6. Rotate the key if it ever leaks. Supabase lets you reset it; update the deployment
   environment at the same time.

---

## 8. Connections and performance

- **Pooler for serverless.** Supabase's transaction pooler (port 6543) works with
  serverless and connection-limited runtimes; the direct connection (5432) works with
  long-lived connections. Choose based on your host.
- **Do not create a client per request in a hot path.** Reuse a module-level client
  where the session is not user-specific.
- **Prefer a single round trip.** A PostgREST query with embedded resources beats
  five sequential queries:

```ts
const { data } = await supabase
  .from('orders')
  .select('id, status, total_amount, order_items ( product_name, quantity, unit_price_amount )')
  .eq('id', orderId)
  .eq('user_id', userId)
  .single();
```

- **RLS policies run per row.** A policy with a subquery over a large table can be
  slow. Index the columns the policy filters on (`user_id`, `tenant_id`,
  `created_at`).
- **Use RPC for complex reads** that RLS would make awkward, with `security definer`
  and a pinned `search_path`.

---

## 9. Migrations

### 9.1 Applying migrations

```bash
# Local: rebuild from scratch
supabase db reset

# Remote: apply pending migrations
supabase db push
```

**`db push` applies migrations; `db reset` is destructive.** Never run `db reset`
against a linked remote project.

### 9.2 In CI

```yaml
- name: Apply migrations
  run: supabase db push --linked
  env:
    SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
    SUPABASE_PROJECT_ID: ${{ secrets.SUPABASE_PROJECT_ID }}
    SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}
```

Apply migrations **before** the new application version starts serving traffic, and
keep migrations backward compatible with the currently deployed version (see
`references/database-design.md` §6.2).

### 9.3 Seeding

`supabase/seed.sql` runs on `db reset`. It must be idempotent — use
`on conflict do nothing` and fixed UUIDs so a reset produces the same state every
time.

```sql
insert into public.roles (id, key, name)
values
  ('11111111-1111-1111-1111-111111111111', 'owner', 'Owner'),
  ('22222222-2222-2222-2222-222222222222', 'admin', 'Admin')
on conflict (id) do nothing;
```

---

## 10. Testing RLS

The most valuable security test in a Supabase application. It proves the **database**
refuses what the application layer would refuse.

```ts
// tests/integration/rls.test.ts
import { describe, expect, it } from 'vitest';
import { createUserClient, createServiceClient, seedUsers } from '@/tests/helpers/supabase';

describe('row level security', () => {
  it('does not let a customer read another customer\'s order', async () => {
    const service = createServiceClient();
    const { customerA, customerB, orderA } = await seedUsers(service);

    const clientA = await createUserClient(service, customerA);

    const { data, error } = await clientA
      .from('orders')
      .select('*')
      .eq('id', orderA.id);

    expect(data).toEqual([]);   // not an error — RLS filters, it does not throw
    expect(error).toBeNull();

    await customerB; // keep the fixture referenced
  });

  it('does not let a customer insert an order they would not own', async () => {
    const service = createServiceClient();
    const { customerA, customerB } = await seedUsers(service);
    const clientA = await createUserClient(service, customerA);

    const { error } = await clientA.from('orders').insert({
      user_id: customerB.id,           // someone else's id
      order_number: 'FORGED-1',
      total_amount: 100,
      email: 'a@example.test',
      shipping_address: {},
    });

    expect(error).not.toBeNull();    // the WITH CHECK policy rejected it
  });
});
```

**Note the difference in the two assertions.** A `select` under RLS returns an empty
set — no error. An `insert` that violates a `with check` policy returns an error.
Test both shapes.

### 10.1 Common RLS failure modes

| Symptom | Cause |
|---|---|
| Everything returns empty | RLS enabled, no policy for the role, or the policy's `using` never matches |
| `permission denied for table` | RLS enabled, no policy at all for that role |
| Customers can read everything | Policy uses `auth.uid() is not null` instead of an ownership check |
| Users can insert other users' rows | Policy has `using` but no `with check` |
| Policy matches but is slow | Subquery in the policy over an unindexed column |
| Staff blocked | The staff check function is not `security definer`, or `search_path` is not pinned |
| Works locally, fails in production | The production database never received the policy migration |
| Service-role "leaks" everything | Expected — the service role bypasses RLS; check the call sites |

### 10.2 CI check

```bash
supabase db lint
```

Supabase's linter flags security-definer functions without a pinned `search_path`,
RLS-disabled tables in the public schema, and functions with overly permissive grants.
Run it in CI and fail the build on errors.

---

## 11. Backups and recovery

- Enable **point-in-time recovery (PITR)** on the production project.
- Backups are included with the platform tier; confirm the retention window matches
  your RPO.
- **Test a restore.** An untested backup is not a backup. Restore to a scratch project
  and run the seed + smoke test.
- Nightly logical exports to object storage as a second line of defence, encrypted.
- Database-level and platform-level backups are different things — have both if your
  RPO requires it.

---

## 12. Platform limits to check before designing

Before you build around a platform capability, confirm the current limit:

- Maximum rows per table and database size per tier.
- Storage bucket size and bandwidth.
- Realtime connections, message rate and payload size.
- Edge Function execution time, memory and cold starts.
- Auth: rate limits on sign-in, email sending quotas, session limits.
- Read replica availability and replication lag.
- Request rate limits on the REST and Storage endpoints.

Design the data model so it does not depend on a limit you have not verified. If a
requirement exceeds a limit, plan the workaround — a separate table, an external
object store, a search index — before you hit it in production.

---

## 13. Pre-ship Supabase checklist

- [ ] RLS enabled on **every** table in the `public` schema.
- [ ] Every table has an explicit policy set — no accidental `using (true)` writes.
- [ ] Every write policy has a `with check`.
- [ ] `auth.uid()` used for ownership; `service_role` never used for user-facing reads.
- [ ] Service-role key is server-only, never `NEXT_PUBLIC_`, never in a client bundle.
- [ ] The service-role CI grep passes.
- [ ] `profiles` table with a trigger; no application data in `auth.users`.
- [ ] Public buckets contain only public media; sensitive files are in a private bucket
      with signed URLs.
- [ ] Storage upload paths are built from a UUID, never from the client's filename.
- [ ] `search_path` pinned on every `security definer` function.
- [ ] The RLS test suite runs in CI with user-scoped clients.
- [ ] `supabase db lint` passes.
- [ ] Migrations applied to production; `db push` runs in CI before deploy.
- [ ] PITR enabled and a restore has been tested.
- [ ] Service-role key rotated if it was ever exposed.

Related: `references/application-security.md` (the broader control set),
`references/database-design.md` (schema and migrations),
`references/authentication-and-rbac.md` (roles, permissions, session handling),
`references/backend-architecture.md` (server-side client construction),
`templates/security-checklist.md` (the pre-ship checklist).
