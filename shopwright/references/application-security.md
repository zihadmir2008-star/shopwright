# Application Security

Security is not a feature you add at the end. It is a set of controls you implement
while you build, and **test** before you claim the work is done.

**Baseline:** OWASP ASVS 5.0.0 (published 30 May 2025) — the current stable release at
the time of writing. Check <https://owasp.org/www-project-application-security-verification-standard/>
before you start, in case a newer stable release exists, and update this document if
it does.

**Requirement ID format:** `v5.0.0-<chapter>.<section>.<requirement>`, for example
`v5.0.0-1.2.5`. Always include the version prefix — identifiers shift between
releases. ASVS defines three verification levels (L1, L2, L3); **target L2** for any
site handling accounts or payments.

> This document maps ASVS **chapters** to the controls you implement in this stack. It
> is not a reproduction of the standard. Read the actual requirement text for the
> exact wording when you need it — a paraphrased requirement is not compliance.

**Claims discipline:** you may state which controls are implemented and which tests
pass. You may **never** state that an application is "fully secure", "certified", or
"ASVS compliant" — compliance is an assessment against the standard performed by a
qualified reviewer, not a claim you make about your own build.

---

## 0. Quick gate

Read `references/security-quick-gate.md` first. It is the mergeable gate you run and
the artefact you attach to the completion report. This document is what the gate
refers to when it maps a check to an ASVS chapter.

**The two documents answer different questions.**

| | `references/security-quick-gate.md` | This document |
|---|---|---|
| Question | *Did I prove it?* | *What does the control look like in code?* |
| Contents | 72 checks — 27 baseline, 45 e-commerce gaps — each with how to test it and the artefact that records the result | The control set chapter by chapter, with the implementation and the code sketch |
| Output | An evidence table: check ID, status, evidence, residual risk, date | A control implemented and verified, in the order the ASVS chapters define |
| Use it when | You are running the gate, at the end of the build | You are implementing a control, or you need to know why one is shaped a certain way |

**How they fit together.** Every check in the quick gate names the ASVS chapter and
section it belongs to, using the chapter names in §1 below. When a check fails, this
document tells you what the correct implementation is — the encoding rule, the policy
shape, the state machine, the cookie flags. When you implement a control from this
document, the quick gate tells you how to prove it worked and where to record the
proof. Neither is complete without the other: a control with no test is a claim, and a
test with no control is a measurement of the wrong thing.

**Order of work.** Implement with this document open, chapter by chapter. Verify with
the quick gate, in order — its baseline checks come first because the e-commerce gap
checks assume the baseline holds. Fix what fails, re-run the gate, and record the second
pass as a separate column. The gate's evidence table is what you paste into the
completion report; its final line, `This report is a review, not a guarantee of
security.`, is the sentence that keeps the report honest.

**What the gate adds beyond the chapters.** This document covers the controls. The
quick gate adds the attacks that only exist because the product sells: price and total
tampering, coupon stacking and replay, stock race conditions, refund and gift-card
abuse, card testing, account recovery abuse, third-party script risk on the checkout
page, webhook replay and out-of-order delivery, and the admin surface itself. None of
those map cleanly to a single ASVS chapter, which is why they live in the gate rather
than in here.

---

## 1. The 17 ASVS chapters

| # | Chapter | What it covers in this stack |
|---|---|---|
| V1 | Encoding and Sanitization | Output encoding, injection prevention, XSS |
| V2 | Validation and Business Logic | Server-side validation, business rule enforcement |
| V3 | Web Frontend Security | CSP, clickjacking, client-side data handling |
| V4 | API and Web Service | REST/JSON security, object-level authorization |
| V5 | File Handling | Upload validation, storage, path traversal |
| V6 | Authentication | Login, registration, recovery, MFA |
| V7 | Session Management | Session tokens, expiry, rotation |
| V8 | Authorization | Access control, least privilege |
| V9 | Self-contained Tokens | JWT/cookie integrity, claims |
| V10 | OAuth and OIDC | Social login, token handling |
| V11 | Cryptography | Key management, hashing, encryption |
| V12 | Secure Communication | TLS, certificate validation, HSTS |
| V13 | Configuration | Hardening, defaults, error pages |
| V14 | Data Protection | PII, retention, masking |
| V15 | Secure Coding and Architecture | Dependency management, threat modeling |
| V16 | Security Logging and Error Handling | Audit trails, error hygiene |
| V17 | WebRTC | WebRTC-specific controls — N/A unless you use WebRTC |

---

## 2. V1 — Encoding and Sanitization

### 2.1 Output encoding

React escapes by default. That protection is lost the moment you reach for raw HTML.

```tsx
// Safe: React escapes the text node
<p>{description}</p>

// DANGEROUS: any HTML in `description` executes
<p dangerouslySetInnerHTML={{ __html: description }} />
```

If you genuinely need rich text (CMS body, product description), sanitize **on write**
and store the sanitized HTML:

```ts
import DOMPurify from 'isomorphic-dompurify';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'h2', 'h3', 'h4'];

export function sanitizeRichText(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'title'],
    ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|tel:)/i,
  });
}
```

Two rules: sanitize on write (so the database never holds active payloads) **and**
encode on render. Defense in depth.

### 2.2 SQL injection

Every query uses parameterized values. Never build SQL by concatenation.

```ts
// Correct — the driver handles quoting
await db.from('products').select('*').eq('category_id', categoryId);

// DANGEROUS — string concatenation
await db.rpc('unsafe_search', { q: `%${searchTerm}%'` });
```

For raw SQL, always parameterize:

```sql
-- Correct
select * from products where name ilike $1;

-- DANGEROUS
select * from products where name ilike '%' || $1 || '%';
```

Also validate **sort and filter column names** against an allowlist — they cannot be
parameterized.

```ts
const SORTABLE = ['price', 'created_at', 'name', 'rating_average'] as const;
type Sortable = (typeof SORTABLE)[number];

function parseSort(input: string): Sortable {
  return (SORTABLE as readonly string[]).includes(input)
    ? (input as Sortable)
    : 'created_at';
}
```

### 2.3 Command injection

Never pass user input to a shell. If you must shell out, use an argument array and
never `sh -c` with interpolated strings.

### 2.4 Template and log injection

Escape or encode values written into logs, CSV exports and HTML emails. A value
containing a newline can forge a log line; a value containing a comma can break a CSV.

---

## 3. V2 — Validation and Business Logic

### 3.1 Validate at the boundary

Every Server Action and Route Handler parses its input with `zod` before touching
data. Reject unknown fields — mass assignment is a real vulnerability class.

```ts
const schema = z
  .object({
    name: z.string().min(1).max(160),
    email: z.string().email().max(254),
    price: z.number().int().nonnegative(),
  })
  .strict(); // reject unknown keys
```

### 3.2 Business rules are server-side

| Rule | Enforced where |
|---|---|
| Discount applies only above a minimum | Service layer, re-read from the DB |
| Stock must cover the requested quantity | Transaction with a row lock |
| Coupon usage limit | Atomic increment in the same transaction |
| Refund cannot exceed the captured amount | `CHECK` + service check |
| An order can only move to the next valid status | State machine guard |
| One review per purchase | `unique` constraint |

### 3.3 Never trust the client

This is the rule that matters most. The browser sends **intent** ("product X,
quantity 2"); the server sends **truth** (price, stock, tax, shipping, permissions).

```ts
// DANGEROUS: the browser decided the total
const { total } = await req.json();

// Correct: the server decides the total
const line = await priceLine(variantId, quantity); // reads price from the DB
```

---

## 4. V3 — Web Frontend Security

### 4.1 Content Security Policy

A strict CSP is the strongest defense against XSS. Start in report-only mode, then
enforce.

```ts
// next.config.ts
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

const csp = [
  "default-src 'self'",
  // Next.js injects inline bootstrap scripts; a nonce is the correct fix.
  `script-src 'self' 'nonce-${process.env.NEXT_RUNTIME_NONCE ?? ''}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'", // Tailwind + inline styles
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''} https://*.supabase.co`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
```

> `strict-dynamic` with a nonce is the modern approach and lets Next.js's own scripts
> load. If nonces prove impractical, `script-src 'self'` plus a strict
> `frame-ancestors` is still better than nothing — but test the app works before
> enforcing, or you will break the site in production.

### 4.2 Client-side data handling

- Do not put secrets in `NEXT_PUBLIC_*`. Anything there is in the shipped bundle.
- Do not ship other users' data to the client "for convenience" — fetch it in the
  component that needs it, on the server.
- Do not store sensitive data in `localStorage` (readable by any XSS). Use cookies
  with `HttpOnly` for sessions.

### 4.3 Clickjacking

`frame-ancestors 'none'` in the CSP and `X-Frame-Options: DENY`. Never allow framing
of authenticated pages.

---

## 5. V4 — API and Web Service

### 5.1 Object-level authorization (IDOR)

Every read and write must verify the caller owns or may access the object.

```ts
// DANGEROUS — any signed-in user can read any order
const { data } = await db.from('orders').select('*').eq('id', orderId).single();

// Correct — the user id is part of the query
const { data } = await db
  .from('orders')
  .select('*')
  .eq('id', orderId)
  .eq('user_id', userId)   // ← the ownership predicate
  .maybeSingle();

if (!data) return { error: 'Not found.' };
```

The same applies to addresses, wishlists, reviews, carts and every other user-owned
row. Where the table has RLS, the predicate is enforced twice — which is exactly what
you want.

### 5.2 Mass assignment

Never pass the request body straight into an update. List the fields explicitly.

```ts
// DANGEROUS
await db.from('profiles').update(payload);

// Correct — explicit allowlist
await db.from('profiles').update({
  full_name: parsed.data.fullName,
  phone: parsed.data.phone,
});
```

### 5.3 API hygiene

| Concern | Rule |
|---|---|
| Error format | A consistent JSON envelope: `{ error: string, fields?: object }` |
| Status codes | `400` validation · `401` no session · `403` no permission · `404` missing or not yours · `409` conflict · `422` unprocessable · `429` rate limited |
| Pagination | Cap the page size (e.g. `limit` max 100). An unbounded `limit` is a DoS vector |
| Sorting / filtering | Allowlist the column names |
| CORS | Only your own origins. Never `*` with credentials |
| Content type | Require `application/json` on JSON endpoints |
| Request size | Cap the body size at the server / platform level |
| Rate limiting | Every endpoint that can be abused: auth, search, coupon validation, newsletter, webhooks, exports |
| HTTP methods | Reject the ones you do not implement |

### 5.4 SSRF

If the server fetches a user-supplied URL (webhook registration, import, image
proxy), you have an SSRF risk.

- Allowlist the hosts, or require the host to be in the user's verified domain list.
- Resolve the hostname and reject private/loopback/link-local ranges.
- Disable redirects, or re-validate each hop.
- Set a short timeout and a response size cap.

```ts
const BLOCKED = new Set(['localhost', '127.0.0.1', '0.0.0.0', '169.254.169.254', '::1']);

export function assertPublicUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== 'https:') throw new Error('HTTPS required.');
  if (BLOCKED.has(url.hostname)) throw new Error('Blocked host.');
  if (url.hostname.endsWith('.internal') || url.hostname.endsWith('.local')) {
    throw new Error('Blocked host.');
  }
  return url;
}
```

---

## 6. V5 — File Handling

### 6.1 Upload validation

Never trust browser-supplied metadata. The `Content-Type` header and the file
extension are both attacker-controlled.

```ts
import { fileTypeFromBuffer } from 'file-type';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export async function validateUpload(file: File): Promise<{ mime: string; ext: string }> {
  if (file.size > MAX_BYTES) throw new Error('File too large.');
  if (file.size === 0) throw new Error('Empty file.');

  const buffer = Buffer.from(await file.arrayBuffer());

  // Sniff the real type from the bytes, not from the header.
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED_MIME.has(detected.mime)) {
    throw new Error('Unsupported file type.');
  }

  return { mime: detected.mime, ext: detected.ext };
}
```

Checklist:
- Size limit (enforce at the server and at the storage bucket).
- Real MIME sniffed from content.
- Extension allowlist derived from the sniffed type — never from `file.name`.
- Re-encode images (strip EXIF, which can carry GPS).
- Store in a bucket with restrictive policies.
- Never serve user uploads from the app origin (no stored XSS via SVG/HTML).
- Generate the storage path server-side (`${uuid}.${ext}`) — never from `file.name`,
  which can contain `../`.

### 6.2 Storage

- Public bucket: product images only, read-only for the public, write for admins.
- Private bucket: invoices, order documents, identity documents — served through
  **short-lived signed URLs** generated server-side after an authorization check.
- Path traversal: build paths from a UUID, never from user input.

---

## 7. V6–V10 — Authentication, Sessions, Authorization, Tokens, OAuth

These five chapters are implemented by `references/authentication-and-rbac.md`. The
non-negotiables, restated as a checklist:

**V6 Authentication**
- [ ] Use the provider's password storage. Never roll your own.
- [ ] Minimum 12-character passwords; block common breached passwords.
- [ ] Generic error messages (no account enumeration).
- [ ] Rate limiting and progressive delay on login, reset and OTP endpoints.
- [ ] MFA enforced for privileged roles.
- [ ] Email verification before account-level actions.
- [ ] Account recovery invalidates other sessions.

**V7 Session Management**
- [ ] `HttpOnly`, `Secure`, `SameSite=Lax` cookies.
- [ ] Server-side identity verification (`getUser()`, not `getSession()`).
- [ ] Idle and absolute timeouts.
- [ ] Rotation on privilege change.
- [ ] Logout invalidates the session server-side.
- [ ] Concurrent-session policy decided and enforced.

**V8 Authorization**
- [ ] Server-enforced RBAC on every sensitive operation.
- [ ] Permission checks in Server Actions, Route Handlers, background jobs and
      webhooks — not only in the UI.
- [ ] Least privilege: default deny.
- [ ] Object-level authorization on every user-owned resource.
- [ ] Staff role changes rotate the session.

**V9 Self-contained Tokens**
- [ ] Never accept a client-supplied token as proof of identity.
- [ ] Validate `exp`, `iss`, `aud` and signature server-side.
- [ ] Do not put mutable data (role, permissions, price) in a long-lived token.
- [ ] Revocation: a token-free check (DB lookup) for anything privileged.

**V10 OAuth and OIDC**
- [ ] `state` parameter for CSRF protection on the callback; validate it.
- [ ] Validate `id_token` signature, `iss`, `aud`, `exp`.
- [ ] Use PKCE for public clients.
- [ ] Do not use a profile field as an authorization decision.
- [ ] Request the narrowest scopes.
- [ ] Handle provider errors without leaking internals.

---

## 8. V11–V13 — Cryptography, Communication, Configuration

### 8.1 Cryptography

- Hash passwords with the provider (bcrypt/argon2 internally) — never MD5 or SHA-1.
- Encrypt sensitive columns with a managed KMS key, not a hardcoded secret.
- Use `crypto.randomUUID()` and the platform CSPRNG for tokens, order numbers and
  reset links. Never `Math.random()`.
- Compare secrets with a timing-safe comparison.

```ts
import { timingSafeEqual } from 'node:crypto';

export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
```

### 8.2 Secure communication

- HTTPS everywhere; HSTS with `includeSubDomains`.
- Never disable certificate validation (including "trust all certs" in test code
  that ships to production).
- Encrypt service-to-service traffic where it leaves the platform.

### 8.3 Configuration

| Item | Requirement |
|---|---|
| Error pages | Generic in production. No stack traces, SQL or internal IDs |
| Debug mode | Off in production. Fail the build if `NODE_ENV=production` and debug flags are on |
| Directory listing | Off |
| Default credentials | Changed before any shared environment |
| Admin paths | Not guessable is **not** a control — authorize properly |
| CORS | Explicit origins only |
| Cookies | Secure flags set |
| Headers | CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` |
| Environment | Validation at boot that fails fast on a missing or malformed variable |

```ts
// src/env.ts
import { z } from 'zod';

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  STRIPE_SECRET_KEY: z.string().startsWith('sk_').optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

export const env = schema.parse(process.env);
```

A missing variable should crash at startup, not at 3 a.m. during a payment.

---

## 9. V14 — Data Protection

- **Minimize collection.** Do not ask for a phone number you never use.
- **Classify data**: public, internal, confidential, regulated.
- **Encrypt in transit** (TLS) **and at rest** (managed platform encryption).
- **Mask** sensitive fields in logs and admin lists (show `••••1234`, not the full
  number).
- **Retention**: purge or anonymize on schedule. See `references/database-design.md` §8.
- **Subject requests**: export and erasure flows must actually work.
- **Third parties**: know what data each provider receives and why.

---

## 10. V15 — Secure Coding and Architecture

- **Threat model** the top three flows (checkout, auth, admin action) before building
  them. A three-line threat model beats a long security document.
- **Dependency hygiene**: commit the lockfile, install the latest stable, run
  `npm audit` (or the equivalent) in CI, and review advisories before bumping.
  Keep the dependency count low — every package is attack surface.
- **Separate the trust boundaries**: the browser, the public API, the admin app and
  background jobs are four different trust levels.
- **Least privilege** for every service credential.
- **No secrets in source, ever.** See §11.

---

## 11. Secrets management

### 11.1 Rules

1. **Never commit `.env` with values.** Only `.env.example`, containing placeholders.
2. **Never paste a production secret into a source file** — not even "temporarily".
3. `NEXT_PUBLIC_*` variables are **public**. They are in the client bundle.
4. The service-role key is server-only and **bypasses RLS**. Its blast radius is the
   entire database.
5. Rotate anything that has ever appeared in a commit, a log, a screenshot or a chat.
6. Different credentials per environment.

### 11.2 The `.env.example` discipline

```bash
# .env.example — committed
NEXT_PUBLIC_SITE_URL=https://example.com
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key   # server only — never exposed
STRIPE_SECRET_KEY=sk_test_xxx                    # test mode until real keys are set
STRIPE_WEBHOOK_SECRET=whsec_xxx
```

### 11.3 Guardrails

```bash
# CI: fail if a service-role key is committed
grep -rn "service_role" --include="*.ts" --include="*.tsx" --include="*.js" src/ \
  && { echo "Service role key found in source."; exit 1; }

# CI: fail if a real .env is staged
git ls-files --error-unmatch .env .env.local 2>/dev/null \
  && { echo "A .env file is tracked in git."; exit 1; }
```

Also add `.env*` to `.gitignore` **except** `.env.example`, and enable secret
scanning in your repository host.

---

## 12. V16 — Security Logging and Error Handling

### 12.1 What to log

Security-relevant events, with enough context to investigate:

- Authentication: success, failure, lockout, password reset requested and completed,
  MFA enrolled/removed, session revoked.
- Authorization: denied attempts, with actor, action, target and reason.
- Administrative actions: every create/update/delete with before-and-after values for
  sensitive fields.
- Data export, bulk operations and role changes.
- Payment state changes and webhook processing.
- Rate-limit trips.

### 12.2 What never to log

| Never | Why |
|---|---|
| Passwords or password hashes | Credential compromise on log read |
| Session tokens, cookies, access/refresh tokens | Session hijack |
| Full card numbers, CVV, or provider secrets | PCI violation |
| Full request bodies on auth endpoints | They contain the password |
| Unredacted PII (full address, phone, ID number) | Privacy exposure; log readers are not the same audience as the data subject |
| Raw SQL with bound values | PII leaks into logs |

```ts
export function redact(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const sensitive = new Set(['password', 'token', 'access_token', 'refresh_token', 'card_number', 'cvv', 'ssn', 'secret']);
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [
      k,
      sensitive.has(k.toLowerCase()) ? '[redacted]' : v,
    ])
  );
}
```

### 12.3 Error hygiene

- Never return a stack trace, SQL statement, internal hostname or ID to the client.
- Map internal errors to a stable, user-facing message plus a correlation id.

```ts
export function toPublicError(error: unknown, correlationId: string) {
  logger.error({ error, correlationId }, 'Unhandled error');
  return { error: 'Something went wrong. Please try again.', correlationId };
}
```

- The correlation id lets support trace a user-visible failure without exposing
  internals.

---

## 13. V17 — WebRTC

Not applicable unless the application uses WebRTC. If it does: restrict `getUserMedia`
to secure origins, never request camera/mic without an explicit user action, and
enumerate devices only with permission. Set `Permissions-Policy` to lock down
unneeded capabilities.

---

## 14. Security testing plan

Security must be **tested**, not described.

### 14.1 Automated tests to write

| Test | How |
|---|---|
| Unauthenticated access is refused | Call each protected action without a session; expect `401` |
| Permission boundaries hold | The authorization matrix from `references/authentication-and-rbac.md` §10 |
| Cross-user access is refused | Create two users; assert user A cannot read user B's order, address, wishlist |
| RLS denies direct table access | Use a user-scoped client, not the service role, and attempt direct reads |
| Invalid input is rejected | Fuzz each action with empty, oversized, wrong-type and boundary values; expect `400` |
| Injection attempts are inert | Submit `' OR 1=1--`, `<script>alert(1)</script>` and `${7*7}` in every text field; assert no change and no error leakage |
| Uploads are rejected | Wrong MIME, oversized, double extension, `.html`/`.svg` payloads; expect rejection |
| Webhook signatures are verified | Send a payload with a bad signature; expect rejection and no state change |
| Amount tampering is refused | Modify the total in the checkout payload; expect the server's computed total to win |
| Headers are present | Assert CSP, HSTS, `X-Content-Type-Options` and `Referrer-Policy` on a response |
| Rate limiting triggers | Exceed the limit; expect `429` |
| No secrets in the repository | Scan the tree and the git history in CI |

### 14.2 Manual checks

- [ ] Registration with an existing email gives the same response as a new email.
- [ ] A signed-out user cannot reach admin pages by URL.
- [ ] Browser dev tools: no `SUPABASE_SERVICE_ROLE_KEY`, no payment secrets in the
      client bundle.
- [ ] `npm audit` output reviewed; no unaddressed high/critical advisories.
- [ ] Error pages show no internals.
- [ ] Log output contains no passwords, tokens or full PII.
- [ ] Backup restore tested.

---

## 15. Claims hygiene

How to report security honestly:

| Say | Do not say |
|---|---|
| "RLS is enabled on all 14 exposed tables, with policies tested for anonymous, customer, support and admin roles." | "The database is secure." |
| "Rate limiting, generic error messages and progressive delay are implemented on the login endpoint." | "We are protected against brute force." |
| "Webhook signatures are verified and handlers are idempotent; a replay test passes." | "Payments are tamper-proof." |
| "These 14 checks in `templates/security-checklist.md` pass; these 3 could not be verified in this environment." | "The application is security certified." |
| "No known critical dependency advisories at the time of build." | "There are no vulnerabilities." |

The completion report must separate **implemented**, **tested**, **unverified** and
**known gaps**.

Related: `references/authentication-and-rbac.md` (V6–V10),
`references/supabase-security-and-architecture.md` (RLS and storage policies),
`references/payment-integration.md` (payment security), `references/backend-architecture.md`
(error handling and logging), `templates/security-checklist.md` (the pre-ship
checklist), `references/acceptance-criteria.md` (the security gate).
