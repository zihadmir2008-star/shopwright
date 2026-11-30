# Authentication and RBAC

Authentication proves **who** the request is. Authorization decides **what** they may
do. Only the first is about credentials; the second is where applications actually get
breached.

**Stack:** Supabase Auth + the `roles` / `permissions` / `role_permissions` /
`user_roles` tables from `references/database-design.md`.

> **Verify the current API.** Supabase's JS SDK methods and their signatures change
> between major versions. Install the latest stable release, pin it, and confirm the
> names and behaviour below against the official documentation before you rely on them.
> The patterns (verify the token server-side, enforce on the server, test per role)
> do not change.

---

## 1. Architecture

```
Browser ──▶ Route Handler / Server Action
                    │
                    ├─ 1. read session cookie
                    ├─ 2. VERIFY token with the auth server  ← getUser(), not getSession()
                    ├─ 3. load roles + permissions for the user id
                    ├─ 4. check the required permission        ← server-side, always
                    ├─ 5. validate input with zod
                    └─ 6. execute
```

Every step 2–4 runs **on the server**, for every request that touches protected data.
A client-side route guard is a UX affordance, never a security control.

---

## 2. Sessions

### 2.1 The single most important rule

| Call | Trust | Use on the server |
|---|---|---|
| `getSession()` | Reads and **decodes** the JWT locally. The contents are attacker-controlled until verified. | **Never** for authorization decisions. |
| `getUser()` | Sends the token to the auth server and **verifies** the signature and expiry. | **Always** for identity and authorization. |

```ts
// src/server/auth/session.ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value;
        },
        set(name, value, options) {
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // The middleware refreshes the session instead; safe to ignore here.
          }
        },
        remove(name, options) {
          try {
            cookieStore.set(name, '', { ...options, maxAge: 0 });
          } catch {
            // See above.
          }
        },
      },
    }
  );
}
```

### 2.2 Cookie posture

- `HttpOnly` — JavaScript cannot read the session cookie, so XSS cannot exfiltrate it.
- `Secure` — HTTPS only.
- `SameSite=Lax` — sent on top-level navigations, not on cross-site subrequests, which
  blocks most CSRF. Use `Strict` for admin-only paths if your sign-in flow allows it.
- Path scoped to `/`.
- The session cookie is rotated on privilege change (sign-in, role change, MFA
  enrolment, password change).

### 2.3 Session lifetime

| Setting | Value | Reason |
|---|---|---|
| Access token TTL | Provider default | Short-lived by design; refreshed transparently |
| Idle timeout | 7 days (customer) · 12 hours (admin) | Ends abandoned sessions |
| Absolute timeout | 30 days (customer) · 8 hours (admin, re-auth) | Caps the damage from a stolen token |
| Admin re-auth | Required for refunds, role changes, payout settings | High-impact actions demand a fresh credential |

Implement the idle/absolute timeout with a `sessions` or `session_grants` table if the
provider's built-in limits are not configurable: store `last_seen_at` and
`absolute_expires_at`, and check them in the session helper on every request.

### 2.4 Middleware refresh

```ts
// src/middleware.ts
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: (name) => request.cookies.get(name)?.value,
        set: (name, value, options) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        },
        remove: (name, options) => {
          request.cookies.delete(name);
          response.cookies.delete(name, options);
        },
      },
    }
  );

  // Refreshes the token when it is close to expiry. Never trust the decoded JWT here.
  await supabase.auth.getUser();

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
```

> The middleware refresh is a **convenience**, not a gate. The authorization check
> still runs in the Server Action or Route Handler.

---

## 3. Authentication flows

### 3.1 Sign up

```ts
// src/app/(auth)/signup/actions.ts
'use server';

import { z } from 'zod';
import { createClient } from '@/server/auth/session';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(12, 'Use at least 12 characters'),
  fullName: z.string().min(1).max(120),
});

export async function signUp(input: unknown) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { error: 'Please check the highlighted fields.' };
  }

  const { email, password, fullName } = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
      data: { full_name: fullName }, // metadata copied into profiles by a trigger
    },
  });

  if (error) {
    // Do not reveal whether the address already exists.
    return { error: 'We could not create the account with those details.' };
  }

  return { success: true, message: 'Check your email to confirm the account.' };
}
```

**Rules:**
- Password minimum length 12 (NIST SP 800-63B guidance favours length over
  composition rules). Block the most common breached passwords if the provider
  supports a check.
- **Never** implement your own password hashing. Use the provider's.
- **Never** reveal whether an email is registered — return the same message either
  way, or an email is an enumeration oracle.
- Send a confirmation email. Mark the profile inactive until `email_verified_at` is
  set.

### 3.2 Sign in

```ts
export async function signIn(input: unknown) {
  const parsed = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }).safeParse(input);
  if (!parsed.success) return { error: 'Invalid email or password.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signWithPassword(parsed.data);

  // One generic message for every failure mode.
  if (error) return { error: 'Invalid email or password.' };

  // Re-verify on the server so we know who we are dealing with.
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Invalid email or password.' };

  await supabase.auth.setSession({
    access_token: '', // refresh handled by the provider client
    refresh_token: '',
  }).catch(() => undefined);

  return { success: true };
}
```

### 3.3 Sign out

```ts
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // Redirect from the caller. Clear any server-side session row too.
}
```

### 3.4 Password recovery

1. The user submits an email → the server calls the provider's reset-password API.
2. Return the same confirmation for every input.
3. The emailed link lands on `/auth/reset-password` with a recovery token.
4. The new password is set through the provider's recovery flow.
5. **Invalidate all other sessions** after a successful reset.

### 3.5 Email verification

Require verification before granting account-level capabilities (placing orders,
saving addresses). Do not block browsing.

---

## 4. The RBAC model

### 4.1 Roles

Roles are **named bundles of permissions** for people who work on the site. Customers
have no role row — they are authenticated users with no staff permissions.

| Role | Scope |
|---|---|
| `owner` | Everything, including role management and billing. Exactly one. |
| `super_admin` | Everything except owner-only operations (transferring ownership). |
| `admin` | All operational modules, no role management. |
| `product_manager` | Products, categories, media, product-facing SEO. |
| `order_manager` | Orders, shipments, refunds, inventory. |
| `content_editor` | CMS pages, banners, blog, FAQ, navigation. |
| `customer_support` | Read-only customer data, order status changes, support notes. |
| `analyst` | Read-only dashboards and reports. No mutations. |

### 4.2 Permissions

Permissions are `resource.action` strings, granular enough to be useful and coarse
enough to manage.

```
products.read  products.write  products.delete
categories.read  categories.write  categories.delete
orders.read  orders.write  orders.refund  orders.cancel
customers.read  customers.write
inventory.read  inventory.write  inventory.adjust
coupons.read  coupons.write
reviews.read  reviews.moderate
cms.read  cms.write
media.read  media.write
staff.read  staff.write  staff.roles
reports.read
settings.read  settings.write
audit.read
```

### 4.3 The matrix

| Permission | owner | super_admin | admin | product_manager | order_manager | content_editor | customer_support | analyst |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| products.read | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| products.write | ✓ | ✓ | ✓ | ✓ | | | | |
| products.delete | ✓ | ✓ | ✓ | ✓ | | | | |
| categories.write | ✓ | ✓ | ✓ | ✓ | | | | |
| orders.read | ✓ | ✓ | ✓ | | ✓ | | ✓ | ✓ |
| orders.write | ✓ | ✓ | ✓ | | ✓ | | ✓ | |
| orders.refund | ✓ | ✓ | ✓ | | ✓ | | | |
| orders.cancel | ✓ | ✓ | ✓ | | ✓ | | ✓ | |
| inventory.write | ✓ | ✓ | ✓ | | ✓ | | | |
| inventory.adjust | ✓ | ✓ | ✓ | | ✓ | | | |
| coupons.write | ✓ | ✓ | ✓ | | | | | |
| reviews.moderate | ✓ | ✓ | ✓ | | | | ✓ | |
| cms.write | ✓ | ✓ | ✓ | | | ✓ | | |
| media.write | ✓ | ✓ | ✓ | ✓ | | ✓ | | |
| staff.write | ✓ | ✓ | | | | | | |
| staff.roles | ✓ | | | | | | | |
| settings.write | ✓ | ✓ | ✓ | | | | | |
| audit.read | ✓ | ✓ | ✓ | | | | | ✓ |

Store it in `role_permissions`. Load it into a typed map and check permissions by key,
never by role name, so adding a role does not require touching the code.

---

## 5. Server-side enforcement

### 5.1 The guard

```ts
// src/server/auth/guard.ts
import 'server-only';
import { createClient } from '@/server/auth/session';
import type { Permission } from '@/server/auth/permissions';

export class AuthError extends Error {
  constructor(
    readonly code: 'unauthenticated' | 'forbidden',
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Verifies the caller. Returns the verified user id or throws. */
export async function requireUser(): Promise<string> {
  const supabase = await createClient();

  // getUser() verifies the token with the auth server.
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new AuthError('unauthenticated', 'Sign in to continue.');
  }

  return data.user.id;
}

/** Loads the caller's permission set. */
export async function getPermissions(userId: string): Promise<Set<Permission>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('user_roles')
    .select('role:roles ( role_permissions ( permission:permissions ( key ) ) )')
    .eq('user_id', userId);

  if (error) throw new Error('Failed to load permissions.');

  const keys = new Set<Permission>();
  for (const row of data ?? []) {
    const role = row.role as {
      role_permissions?: { permission: { key: Permission } | null }[];
    } | null;
    for (const rp of role?.role_permissions ?? []) {
      if (rp.permission) keys.add(rp.permission.key);
    }
  }
  return keys;
}

/** Asserts a permission. Throws AuthError otherwise. */
export async function requirePermission(permission: Permission): Promise<string> {
  const userId = await requireUser();
  const permissions = await getPermissions(userId);

  if (!permissions.has(permission)) {
    throw new AuthError('forbidden', 'You do not have permission to do that.');
  }

  return userId;
}
```

### 5.2 Using it

```ts
// src/app/(admin)/admin/orders/[id]/refund/actions.ts
'use server';

import { requirePermission } from '@/server/auth/guard';
import { recordRefund } from '@/server/services/refunds';

export async function refundOrder(orderId: string, amountMinor: number) {
  // 1. Authorize — before touching anything.
  const actorId = await requirePermission('orders.refund');

  // 2. Validate input.
  const parsed = z.object({
    orderId: z.string().uuid(),
    amountMinor: z.number().int().positive(),
  }).safeParse({ orderId, amountMinor });
  if (!parsed.success) return { error: 'Invalid refund request.' };

  // 3. Execute, in a transaction, idempotently.
  const result = await recordRefund(parsed.data.orderId, parsed.data.amountMinor, actorId);

  return { success: true, refundId: result.id };
}
```

**The order is always: authorize → validate → execute.** Authorizing after
validation is fine; authorizing after execution is not.

### 5.3 Route Handlers

```ts
// app/api/admin/orders/route.ts
import { NextResponse } from 'next/server';
import { requirePermission, AuthError } from '@/server/auth/guard';

export async function GET(request: Request) {
  try {
    await requirePermission('orders.read');
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.code === 'unauthenticated' ? 'Sign in required.' : 'Forbidden.' },
        { status: error.code === 'unauthenticated' ? 401 : 403 }
      );
    }
    throw error;
  }

  // ...handler
}
```

### 5.4 Mapping errors to responses

| Situation | Status | Body |
|---|---|---|
| No session | `401` | `{ error: 'Sign in required.' }` |
| Signed in, insufficient permission | `403` | `{ error: 'Forbidden.' }` |
| Resource does not exist **or** belongs to another user | `404` | `{ error: 'Not found.' }` |
| Validation failed | `400` | `{ error: '…', fields: { … } }` |
| Rate limited | `429` | `{ error: 'Too many requests.' }` + `Retry-After` |

Returning `404` rather than `403` for someone else's resource prevents ID enumeration.
A support agent who cannot see customer A's order should get `404`, not `403` — the
difference leaks the existence of the record.

### 5.5 The non-negotiable rules

1. **Hiding a button is not authorization.** The server must refuse the operation
   whether or not the UI shows the control.
2. **Frontend route protection is not a security boundary.** A redirect in a layout
   is UX; the Server Action is the boundary.
3. **Never check permissions on the client.** A client can be modified.
4. **A permission check must be on every sensitive operation**, including ones behind
   a web UI only — bulk actions, exports, background jobs and webhooks all need it.
5. **Service-role keys bypass RLS.** Any code path using the service role must perform
   its own permission check — RLS will not do it for you.

---

## 6. Staff lifecycle

### 6.1 Invitation

1. The owner or super admin invites an email with a role.
2. The invitation creates a `user_roles` row **after** the user accepts and signs up
   (or immediately, keyed by email, and applied on first sign-in).
3. Invitations expire after 7 days.

### 6.2 Role changes

- Changing a role **rotates the session** so the new permission set takes effect
  immediately, and revokes the previous session tokens where the provider supports it.
- **Protect the last owner.** Refuse to remove or demote the only `owner`.
- A user cannot grant a role they do not hold. `staff.roles` is separate from
  `staff.write` precisely so that an admin can add support staff without being able to
  promote someone to owner.

### 6.3 Offboarding

Deactivate, not delete: keep the `audit_logs` rows attributable.

```sql
update profiles set is_active = false where id = :staff_id;
delete from user_roles where user_id = :staff_id;
```

Also revoke active sessions. Audit logs stay — they reference `actor_id` with
`on delete set null` so history survives.

---

## 7. Admin MFA

Require a second factor for privileged roles: `owner`, `super_admin`, `admin`, and
any role with `staff.roles`, `settings.write`, `orders.refund` or `audit.read`.

- Enrolment: QR code + recovery codes. Recovery codes are shown **once** and stored
  hashed.
- Enforcement: the admin area requires a verified second factor before rendering
  privileged content. If the provider's MFA state is not available in your session
  claims, verify it server-side through the provider API — do not trust a client flag.
- Recovery: an admin who loses their device uses a recovery code, and the recovery is
  written to the audit log.
- Test the MFA path. It is the path you will need at the worst possible time.

---

## 8. Brute-force protection

| Layer | Control |
|---|---|
| Login endpoint | Rate limit by IP **and** by email: 5 failed attempts / 15 min per email, 20 / hour per IP |
| Password reset | 3 requests / hour per email; always return success |
| OTP / magic link | Rate limit per address and per device |
| Progressive delay | After each failure, add a delay: 0 s, 1 s, 2 s, 4 s, 8 s (capped) |
| Lockout | Optional, and risky — an attacker can lock out a real user. Prefer delay + monitoring |
| Monitoring | Alert on failure spikes, on one account failing across many IPs (credential stuffing) and on many accounts failing from one IP |

```ts
// src/server/auth/rate-limit.ts
interface Bucket {
  count: number;
  resetAt: number;
  failures: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs, failures: 0 });
    return { allowed: true, retryAfter: 0 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { allowed: true, retryAfter: 0 };
}
```

> The in-memory map above is **per instance** and resets on deploy. It is fine for
> local development. In production use a shared store (Redis, or a Postgres table
> with an atomic upsert) so the limit is global.

Always return a **generic** error message. "Invalid email or password" for a wrong
password and for a non-existent account alike.

---

## 9. Customer vs staff separation

Support agents are staff with a narrow permission set. They must not be able to:

- See orders belonging to other agents' queues unless granted.
- See full payment details or provider references.
- Export customer lists.
- Read internal notes on accounts they do not own.

Enforce this with permissions, and additionally with **row-scoped queries** — a
permission grants the *action*, not the *row*. A support agent with `customers.read`
still needs a filter:

```ts
// Customers are scoped by assigned agent, unless the role grants 'customers.read.all'.
const scope = permissions.has('customers.read.all')
  ? {}
  : { assigned_agent_id: actorId };
```

---

## 10. Testing authorization

### 10.1 The matrix

Build one test per cell. This is the single highest-value test suite in the project.

| Operation | customer | support | analyst | product_mgr | order_mgr | editor | admin | owner |
|---|---|---|---|---|---|---|---|---|
| Read own order | ✓ | ✓ | ✓ | – | ✓ | – | ✓ | ✓ |
| Read another customer's order | ✗ | scoped | ✓ | ✗ | ✓ | ✗ | ✓ | ✓ |
| Update order status | ✗ | scoped | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| Issue a refund | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| Create a product | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ |
| Delete a product | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✓ | ✓ |
| Publish a CMS page | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |
| Moderate a review | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✓ |
| Adjust inventory | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ |
| Change store settings | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ |
| Grant a role | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| Read the audit log | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ | ✓ | ✓ |

### 10.2 Integration test with role-scoped clients

```ts
// tests/integration/authorization.test.ts
import { describe, expect, it } from 'vitest';
import { createServiceClient, createUserClient } from '@/tests/helpers/supabase';

const OPERATIONS = {
  'orders.refund': 'refundOrder',
  'products.write': 'createProduct',
  'staff.roles': 'assignRole',
} as const;

describe('authorization matrix', () => {
  it('refunds a refund for every role without orders.refund', async () => {
    const service = createServiceClient();

    for (const role of ['support', 'analyst', 'product_manager', 'content_editor']) {
      const client = await createUserClient(service, { email: `${role}@example.test`, role });

      await expect(
        client.from('orders').update({ status: 'refunded' }).eq('id', orderId)
      ).rejects.toThrow();
    }
  });

  it('allows orders.refund for order_manager', async () => {
    const service = createServiceClient();
    const client = await createUserClient(service, {
      email: 'order_manager@example.test',
      role: 'order_manager',
    });

    const { error } = await client
      .from('orders')
      .update({ status: 'refunded' })
      .eq('id', orderId);

    expect(error).toBeNull();
  });
});
```

> This test uses the **user-scoped** client, so it exercises RLS, not just the
> application layer. That is the point — a permission check in TypeScript does not
> protect a table that a user-scoped client can read directly.

### 10.3 What else to test

- [ ] Unauthenticated request to a protected route → `401`.
- [ ] Authenticated but unpermitted request → `403`.
- [ ] Requesting another user's resource → `404`, not `403`.
- [ ] Missing/invalid input → `400` with field errors.
- [ ] Expired session → `401`, and the UI redirects to sign-in.
- [ ] A disabled staff account cannot sign in.
- [ ] Revoking a role takes effect on the next request.
- [ ] A service-role code path enforces its own permission check.
- [ ] Rate limiting triggers after the configured number of failures.
- [ ] The generic error message is returned for unknown email and wrong password.

---

## 11. Common mistakes

| Mistake | Consequence |
|---|---|
| Using `getSession()` for authorization | Attacker can forge claims from a decoded JWT |
| Checking permissions in a React component | Any client can call the Server Action directly |
| Using the service-role key for normal reads | RLS is bypassed everywhere |
| Trusting a role claim embedded in the JWT | Role changes do not apply until the token refreshes |
| Deleting staff instead of deactivating | Audit history loses its actor |
| Returning `403` for another user's resource | Leaks the existence of records |
| Revealing whether an email is registered | Account enumeration |
| Locking accounts after N failures | Attackers can lock out real users |
| Forgetting the admin route guard | A "hidden" admin page is still reachable |
| Storing permissions only in the UI | The server has no idea what a user may do |

Related: `references/database-design.md` (role and permission tables),
`references/application-security.md` (ASVS chapters V6–V10),
`references/supabase-security-and-architecture.md` (RLS policies that enforce this at
the data layer), `references/admin-dashboard-blueprint.md` (which admin screens need
which permission), `templates/admin-permissions-template.md` (the matrix artifact),
`templates/security-checklist.md` (the pre-ship checklist).
