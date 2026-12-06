# Runtime Fallbacks — When the Preferred Stack Is Not Available

> Added in v1.1.0 after a full production build ran end-to-end in an
> environment with **no Supabase project, no Docker, and no payment-provider
> credentials**. Everything below was exercised, not theorised.

The default stack in `SKILL.md` is the right target. It is not always reachable.
This document is the ordered fallback plan for the situations that actually
block a build, and the point at which you must stop and report rather than
substitute.

---

## 0. The rule that overrides everything

**Substituting infrastructure changes what you can honestly claim. Never
substitute silently.**

If you swap Supabase for a local Postgres, the deliverable is still a real
full-stack application — but the completion report must say which parts were
exercised against which engine, and which were not verified at all. A report
that says "Supabase RLS verified" when only a local Postgres was tested is a
false report, and it is worse than no report.

---

## 1. Can you reach Supabase?

Check in this order, and stop at the first "yes".

| # | Check | Command / signal |
|---|---|---|
| 1 | Supabase credentials in the environment | `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` present |
| 2 | The Supabase CLI is installed and Docker is running | `supabase --version`, `docker info` |
| 3 | A local Supabase stack can be started | `supabase start` (needs Docker) |

**All three fail → go to §2.** Do not attempt to create a Supabase account, do
not ask the user for credentials you were not given, and do not silently swap
the database.

---

## 2. Fallback: a real local PostgreSQL, same SQL, same RLS

The architecture is Postgres. Only the *host* changes. Keep the schema, the
migrations, the RLS policies and the role model **byte-identical** to what you
would deploy to Supabase, so the project can be pointed at a hosted project
later with a connection string and nothing else.

**Option A — embedded Postgres in the project (no system install):**

```bash
npm i -D embedded-postgres
```

```js
// scripts/db-server.mjs
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';

const DATA_DIR = `${process.cwd()}/.pgdata`;
const pg = new EmbeddedPostgres({
  databaseDir: DATA_DIR,
  user: 'postgres',
  password: 'postgres',
  port: 55432,
  persistent: true,
});

// initdb refuses a non-empty directory, so only initialise a new cluster.
if (!fs.existsSync(`${DATA_DIR}/PG_VERSION`)) await pg.initialise();
await pg.start();
```

`embedded-postgres` ships prebuilt binaries for macOS, Linux and Windows x64
and needs no container runtime. It is a **development** dependency — a hosted
Postgres (Supabase, Neon, RDS) remains the production target.

**Option B — a PostgreSQL you already have.** Check for a local service, a
container image, or an instance the user already runs. Use it.

### 2.1 Roles still work exactly the same

The Supabase model is "the app connects as a restricted role, then assumes a
scoped role per request". That model is a *Postgres* model, not a Supabase
model, and it survives the substitution:

```sql
create role app_runtime login noinherit nobypassrls password '...';
create role app_customer nologin noinherit nobypassrls;
create role app_staff_admin nologin noinherit nobypassrls;
-- ... one per scope you need
grant app_customer, app_staff_admin to app_runtime;
```

`NOINHERIT` matters: `app_runtime` must not silently hold the privileges of the
scoped roles, or every request would run with the wrong policy set.

Per request, inside a transaction:

```sql
begin;
set local role app_customer;
select set_config('app.current_user_id', '<uuid>', true);
select set_config('app.current_role', 'customer', true);
-- queries here are evaluated against app_customer's RLS policies
commit;
```

**Never connect the application as the table owner.** A superuser or the owner
of a table bypasses RLS, so every policy you wrote becomes untested. If your
queries "work" as `postgres` but fail as `app_runtime`, the policies are doing
their job.

### 2.2 Auth: what to do when Supabase Auth is unreachable

Supabase Auth is GoTrue. When it is unavailable, you still owe the user real
authentication with a real session model — not a fake login that only hides a
nav item.

| Piece | Supabase | Fallback |
|---|---|---|
| Password storage | bcrypt in `auth.users` | `scrypt` from the Node standard library (`node:crypto`) — no native module to compile |
| Session | Supabase JWT + refresh | Random 32-byte token in an httpOnly, SameSite=Lax cookie; store only its SHA-256 hash in a `sessions` table |
| User record | `auth.users` | Your own `profiles` table, linked to `roles` / `user_roles` |
| Session lookup | `auth.getUser()` | `SELECT ... FROM sessions WHERE token_hash = $1 AND expires_at > now()` |
| Server-side check | `getUser()` (verified) | Same lookup — a decoded-but-unverified token is attacker-controlled input |

Rules that do not change:

- The session cookie is `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- The stored session value is a **hash**, never the token itself.
- Authorization is checked on the server on every request. A hidden menu item
  is not authorization.
- `requireUser()` / `requireStaff(permission)` guards redirect rather than
  throw when the layout and the page render in parallel — otherwise the page's
  error wins and the user sees a 500 instead of a login prompt.

### 2.3 Storage

Supabase Storage (S3-backed) becomes a local directory served by a route
handler, or an object-storage bucket you already have. Keep the same
interface — `upload(path, body, contentType)` and a public URL — so swapping
back is one file.

### 2.4 Migrations

Run migrations against the local Postgres with a superuser connection
(`MIGRATION_DATABASE_URL`), because migrations create roles and enable RLS —
the application role cannot do that. The application itself connects with the
restricted role. Keep both URLs in `.env.example`, clearly labelled.

---

## 3. Payments: when there are no provider credentials

**Do not fake a payment and do not describe a mock as a live integration.**

Build an explicit, labelled test adapter behind the same interface:

```ts
export interface PaymentProvider {
  createIntent(input: CreateIntent): Promise<Intent>;
  verifyWebhook(request: Request): Promise<VerifiedEvent>;
}

export const testProvider: PaymentProvider = { /* records a paid payment row */ };
```

Requirements for the test adapter:

- It is selected only when real credentials are absent, and the code says which.
- It records a real `payments` row and a real `payment_events` row, so the order
  lifecycle, the admin order view and the refund path all behave correctly.
- The checkout UI **states** that it is a test adapter. A shopper must never
  read "payment captured" and believe money moved.
- The completion report lists it under *unverified against a real provider*.

Real credentials arrive → swap the adapter, keep the interface.

---

## 4. When you genuinely cannot continue

Report and stop. Do not build a facade.

The honest report says: what you built, what you ran, what the evidence was, what
is blocked, and exactly what the user or the environment must provide.

Specifically, a **local Postgres fallback is still a real database** and the
project is still a real full-stack application — you may claim that, and you
may claim that RLS was exercised, because it was.

What you may **not** claim without evidence:

| Claim | Requires |
|---|---|
| "Supabase Auth is integrated" | A reachable Supabase project, or an explicit first-party implementation |
| "Payments are integrated" | Verified provider credentials and a successful test transaction |
| "Deployed" | A successful deployment URL that was fetched and checked |
| "RLS is enforced" | Evidence the database **refused** an unauthorized read/write — not that the policy text exists |
| "Accessible" | An automated check with results, plus a manual keyboard pass |

---

## 5. Stack version drift

Do not hardcode framework versions in the skill or in generated projects. A
skill that pins "Next.js 15" is wrong the day Next.js 16 ships, and the agent
that reads it may install a version with removed APIs.

Verify at build time instead:

```bash
npm view next version
npm view react version
npm view tailwindcss version
```

Pin the **resolved** versions in the project's lockfile so the build is
reproducible — but instruct the agent to *discover* them, never to copy them
from the skill.

Check the API surface you rely on before using it. Framework majors remove
commands and change caching semantics. One linting command was removed, and
"Cache Components" mode changes how routes are prerendered: a route that reads
cookies must be request-time, or wrapped in `<Suspense>`. Read the official
documentation for the version you actually installed.

---

## 6. Checklist before you claim a fallback build is done

- [ ] The application connects as a restricted role, not as the table owner.
- [ ] A negative test proves the database refuses a cross-tenant read.
- [ ] The session cookie is httpOnly, hashed at rest, and expires.
- [ ] The UI states plainly which parts are test adapters.
- [ ] Migrations run against the admin URL; the app runs against the app URL.
- [ ] The completion report separates *implemented*, *tested*, *unverified* and
      *blocked*, and names the exact missing credential or service.

---

## 7. Windows and encoding traps

The fallback stack is most likely to be run on the machine you are sitting at, and
that machine is often Windows. Three traps cost real time.

### 7.1 PostgreSQL refuses a migration file that starts with a BOM

PowerShell's `Set-Content -Encoding UTF8` writes a UTF-8 BOM. PostgreSQL reads the
file as UTF-8 and stops:

```
character with byte sequence 0xef 0xbb 0xbf in encoding "UTF8" has no equivalent
in encoding "WIN1252"
```

The error names an encoding, not a BOM, so it reads like a server configuration
problem. Strip the BOM before applying:

```bash
node -e "const fs=require('fs');const p=process.argv[1];const b=fs.readFileSync(p);if(b[0]===0xef&&b[1]===0xbb&&b[2]===0xbf)fs.writeFileSync(p,b.subarray(3));" <migration.sql>
```

Write migration files with a tool that does not add a BOM, and check the first three
bytes when a migration fails immediately with no other output.

### 7.2 npm blocks install scripts by default

Recent npm versions do not run `postinstall` scripts unless they are explicitly
allowed. Packages that ship a native binary through a postinstall step install
successfully and then fail at runtime with a missing or corrupt binary.

```bash
npm install-scripts ls               # review what was skipped
npm install-scripts approve <package> # allow one package
```

Two that matter for the fallback stack:

| Package | What the script does | Symptom if skipped |
|---|---|---|
| `esbuild` | places the platform binary | `tsx` and `vitest` fail to start |
| `embedded-postgres` | hydrates the PostgreSQL symlinks | the server starts and then cannot find `initdb` |

**The embedded-postgres script is platform-dependent, and that is the trap.** Its
`native/pg-symlinks.json` lists the shared-library sonames the PostgreSQL binaries
load — on Linux x64 that is 14 entries (`libecpg.so`, `libicudata.so`,
`libicuuc.so`, …). The Windows package ships the same libraries with no symlinks
to create, so its manifest is empty and the script does nothing. A developer on
Windows therefore never sees the problem, and the same instructions fail on Linux
and macOS with a confusing error about a missing shared library.

A truncated download looks exactly like a skipped script: the package is present
and the binary is the wrong size. Check the file size before changing any code.

**`npm rebuild` does not lift the block.** It is subject to the same policy, so it
leaves the binary missing while appearing to do something. `npm install-scripts approve
--all` does work, but it approves every install script in the tree, which turns off a
supply-chain protection to work around two known packages.

Run the two scripts explicitly instead. This is dependency-free and works on every
platform, and it should verify the artifact afterwards rather than trust the exit code:

```js
// tools/run-postinstalls.mjs — run after npm ci
const { spawnSync } = require('node:child_process');
spawnSync(process.execPath, ['node_modules/esbuild/install.js'], { stdio: 'inherit' });
// then: node_modules/@esbuild/<platform>/esbuild --version must succeed, and
// node_modules/embedded-postgres/node_modules/@embedded-postgres/<platform>/native/bin/
// must contain initdb and postgres
```

The symptom of a skipped `esbuild` script is worth recognising, because it points
somewhere unhelpful: `npm run db:migrate` fails with `command failed … tsx
src/db/migrate.ts`, which reads like a bug in the migration rather than a missing
binary.

### 7.3 PowerShell 5.1 has no `&&` and no `||`

Chain with separate statements and check `$LASTEXITCODE` after each native command.
A wrapper that treats stderr as an error will report a failure for a command that
only printed a warning — and will report it as a failure with the warning text
buried in the error stream.
