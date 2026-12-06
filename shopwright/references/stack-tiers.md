# Stack Tiers

A tier says one thing: **how much of this build was specified in advance, and how much
of it was actually exercised.** It is not a quality ranking and it is not a
substitution for testing. It is the honest label on a report.

The tiers exist because the requests this skill receives do not all name a stack. Some
say "build a premium shoe store" and expect the default. Some say "we use Laravel, keep
us on Laravel". Some say "here is an internal API, wire it into our existing service".
The tier records which of those you are in, and therefore what the report is allowed to
claim.

**The invariant:** a tier never changes the security, the architecture or the commerce
rules. It changes only the amount of implementation detail that was pre-specified, and
therefore the wording of the report.

---

## Tier 1 — Fully specified and tested

The whole stack is specified by this package: the layout, the migrations, the row-level
policies, the payment adapter, the session model and the test commands are all written
down, and the skill's own continuous integration exercises them.

**What Tier 1 means in practice:**

1. The project layout is the one in the scaffold: `src/app` for routes, `src/components`
   for components, `src/lib` for domain logic, `src/styles` for tokens.
2. The schema, the migrations and the row-level policies are the ones in
   `references/database-design.md` and `references/supabase-security-and-architecture.md`.
3. The payment adapter is the interface in `references/payment-integration.md`.
4. The authentication and session model is the one in
   `references/authentication-and-rbac.md`.
5. The test commands are the ones in `references/testing-and-quality-assurance.md`, and
   the acceptance gate is the one in `references/security-quick-gate.md`.

**Tier 1 is the only tier this skill's own continuous integration exercises.** The
scaffold, the validator and the test suites run against Tier 1. A Tier 2 or Tier 3 build
inherits the requirements and the review gate, but it does not inherit an executed
test suite — it inherits the obligation to run the equivalent one yourself.

**What Tier 1 lets the report claim:** that the build was exercised against the
specified stack, with named commands and named results. It still does not let the report
say the application is secure, certified or compliant with a standard.

---

## Tier 2 — Stack-neutral requirements with adapter guides

The stack is named by the user and is not the default, but the requirements are the
same ones this package specifies. You implement the same security controls, the same
architecture and the same commerce rules — using the framework's own idioms — and you
read the adapter notes before you start.

**What Tier 2 means in practice:**

1. The schema, the money model, the stock model, the order state machine, the payment
   state machine, the session model and the permission model are unchanged.
2. The controls in `references/application-security.md` and the checks in
   `references/security-quick-gate.md` are unchanged. A Laravel build denies by default
   exactly as a Next.js build does.
3. The implementation differs: the router, the ORM, the migration tool, the template
   layer, the session storage and the test runner are the framework's own.
4. You write the adapter notes for the framework before building, and you record them
   in the project brief.
5. The QA gate is the same gate, run with the framework's equivalent commands.

**What Tier 2 lets the report claim:** that the build was implemented on the named
stack against the same requirements, with the commands you actually ran. It does not
let the report imply that the framework's own defaults were verified by this package.

---

## Tier 3 — Allowed, untested

The stack is not one this package specifies and not one it has an adapter guide for.
You may still build it, and the requirements still apply.

**What Tier 3 means in practice:**

1. The security, architecture and commerce requirements apply in full. There is no
   reduced bar for an unusual stack.
2. You implement the controls using the stack's own idioms, and you document the
   mapping from each control to the code that implements it.
3. The final report labels the stack **"untested stack"** and lists, separately, what
   was verified and what was not.
4. Nothing in the report implies this package validated the stack.

**What Tier 3 lets the report claim:** only what you measured. The label itself is
part of the deliverable.

---

## Choosing a tier

Apply these rules in order. The first rule that matches decides the tier.

1. **Did the user name a framework?** If they named one and it is in the Tier 2 list,
   the tier is **Tier 2**. Their choice outranks the default.
2. **Is the stack named one this package specifies?** If the named stack is the Tier 1
   reference stack, the tier is **Tier 1** regardless of who named it.
3. **Does the project have to run inside an existing system?** If the request is to
   build into an existing application, an existing service or an existing pipeline, the
   tier is **Tier 3** unless that existing system is the Tier 1 reference stack. You are
   extending something whose conventions you did not choose.
4. **Is the request only for a component of a site** — a single page, a checkout
   fragment, a design system — with no application around it? The tier system applies
   to whole builds. Say so in the brief and apply the security and content rules of the
   relevant tier to the part you built.
5. **Is the stack one of the Tier 2 frameworks but with a framework version or a
   template the package does not know?** The tier is **Tier 2**, and the version
   difference goes into the adapter notes.
6. **Is the stack something else entirely?** The tier is **Tier 3**. It is allowed. The
   report says so.
7. **Does the request constrain the stack at all?** If it does not, the tier is
   **Tier 1**. Tier 1 is the default: the reference stack, fully specified, with the
   requirements already written down and the test commands already known.

**Record the decision.** The brief carries a `Stack tier` row with the tier, and a
`stack` field with the named framework when the tier is 2 or 3. The report repeats it.

**Never upgrade a tier by assertion.** A Tier 3 build does not become Tier 2 because
the code looks like the reference stack, and a Tier 2 build does not become Tier 1
because it uses the same language. The tier is decided by the decision procedure above,
at the start.

---

## Tier 1 reference stack

Everything below is specified. It is written down so that the build is repeatable and
so that the report can point at a document rather than at a memory.

### Framework and language

| Item | Specification |
|---|---|
| Framework | Next.js, latest stable — verify the current version with `npm view next version` and do not hard-code a number in a command or a document |
| Router | App Router, with route groups for the public site, the account area and the admin area |
| UI runtime | React 19 |
| Language | TypeScript, `strict: true` |
| Styling | Tailwind CSS v4, CSS-first tokens in `app/globals.css` via `@theme` and `@theme inline` |
| Components | shadcn/ui primitives, with a shared variant vocabulary |
| Animation | `motion` for transitions, driven by the token durations and easings |
| Icons | `lucide-react` |
| Validation | `zod` at every boundary — every Server Action and Route Handler parses its input |
| Backend shape | Server Actions for mutations, Route Handlers for webhooks and public APIs, a service layer for business logic |
| Database | PostgreSQL, either through Supabase or against a PostgreSQL instance directly |
| Schema migrations | Plain SQL in `supabase/migrations/*.sql`, applied in filename order; never edit an applied migration |
| Access control | Row-level security on every table in the public schema, with explicit policies per role and a `with check` on every write policy |
| Money | Integer minor units plus an ISO currency code. Never a float |
| Stock | One row per variant in `inventory`, with an immutable `inventory_movements` ledger beside it |

### Project layout

```
src/
  app/            # routes: (shop), (account), (admin), api/
  components/     # ui/ primitives, marketing/ composites, admin/ composites, patterns/
  lib/            # domain logic: pricing, cart, money, validation, catalogue
  styles/         # tokens.css — the single token source
supabase/
  migrations/     # *.sql in filename order
docs/
  project-brief.md
  completion-report.md
  security-quick-gate.md
tests/
  unit/  integration/  e2e/  security/
```

### Authentication and session model

| Concern | Specification |
|---|---|
| Identity | The identity provider owns registration, password storage and session issuance |
| Password storage | The provider's maintained storage — never an application-side hash |
| Server-side identity | A **verifying** call on every request. A locally decoded token is attacker-controlled input |
| Session cookie | `HttpOnly`, `Secure`, `SameSite=Lax`; `Strict` on admin-only paths where the flow allows it |
| Session lifetimes | Idle 7 days and absolute 30 days for customers; idle 12 hours and absolute 8 hours for staff |
| Rotation | The session identifier rotates on sign-in, on multi-factor enrolment and on any privilege change |
| Revocation | Logout, password reset and staff removal invalidate the session server-side |
| Authorisation | Server-enforced role and permission checks on every sensitive operation, with object-level ownership predicates on every user-owned query |
| Database access | A user-scoped client for request paths; the service-role key only where it is genuinely required, server-side only |
| Multi-factor | Required for privileged roles, verified server-side before the session is issued |

### Payment adapter interface

One interface, one folder per provider. Business logic never learns which provider
processed a payment.

```ts
export interface PaymentProvider {
  readonly name: string;
  readonly supportedMethods: readonly PaymentMethod[];

  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  verifyWebhook(input: VerifyWebhookInput): Promise<ProviderEvent>;
  refund(providerReference: string, amount: number, reason?: string): Promise<{ refundReference: string }>;
  getStatus(providerReference: string): Promise<{ status: PaymentStatus; raw: unknown }>;
}
```

The contract around it: the amount is recomputed on the server, the webhook signature is
verified against the raw body, every handler is idempotent, and only the server advances
the payment state.

### Test commands

| Gate | Command |
|---|---|
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm run test:unit` |
| Integration tests | `npm run test:integration` |
| Build | `npm run build` |
| End-to-end tests | `npm run test:e2e` |
| Security gate | `npx playwright test tests/security` plus `references/security-quick-gate.md` |
| Visual review | `npx playwright test --config=playwright.responsive.config.ts` at 360, 390, 768, 1024, 1440 and 1920 px |
| Dependency audit | `npm audit --audit-level=high` |
| Skill package validation | `node scripts/validate-skill.mjs` |

A report records the actual exit status of each command. A command that was not run is
recorded as not run.

---

## Tier 2 adapter matrix

The framework changes the implementation. It does not change the requirements. Read
the named guides before you start, and write the adapter notes into the brief.

| Stack | What stays identical (security, architecture, commerce rules, QA gate) | What changes (implementation notes) | Adapter guide to read |
|---|---|---|---|
| **Laravel** | Server-side authorisation on every action, deny by default, object-level ownership on every user-owned query, integer minor units for money, the same order and payment state machines, the same security gate and QA gate | Routing through the framework's route definitions and middleware; authorisation through policies and gates on the model and controller; migrations as versioned schema classes applied in order; session storage in the framework's own session driver with the same cookie flags and lifetimes; validation through the framework's validator; server-rendered templates; the test runner is the framework's own, so the gate commands map to it | `references/backend-architecture.md`, `references/authentication-and-rbac.md`, `references/database-design.md`, `references/payment-integration.md`, `references/application-security.md` |
| **Django** | Same requirements, same gate | Routing through URL configuration and views; authorisation through a permission class per view plus object-level query filters; migrations as versioned migration files applied in order; the ORM's own migrations and constraints stand in for raw SQL, with the constraint semantics of `references/database-design.md` preserved; sessions in the framework's session backend with the same cookie flags; templates rendered server-side; the test runner is the framework's own | `references/backend-architecture.md`, `references/authentication-and-rbac.md`, `references/database-design.md`, `references/payment-integration.md`, `references/application-security.md` |
| **Express** | Same requirements, same gate | The framework is a routing and middleware layer, so the architecture is explicit rather than conventional: a route layer, a service layer, a data layer and an authentication middleware that runs before every protected route. Validation with the same schema library; sessions through the middleware's own session store with the same cookie flags; the test runner is the framework's own | `references/backend-architecture.md`, `references/authentication-and-rbac.md`, `references/database-design.md`, `references/payment-integration.md`, `references/application-security.md` |
| **NestJS** | Same requirements, same gate | Decorators and guards replace the middleware layer: a guard that resolves the caller and the permission runs before every handler, and a pipe parses and validates every input. Modules replace folders, with the service layer as providers; migrations as versioned migration files; the ORM's own constraints stand in for raw SQL; sessions through the framework's own session handling with the same cookie flags; the test runner is the framework's own | `references/backend-architecture.md`, `references/authentication-and-rbac.md`, `references/database-design.md`, `references/payment-integration.md`, `references/application-security.md` |
| **Rails** | Same requirements, same gate | Routing through the route file; authorisation through policies and before-actions, with object-level scoping in the query scope itself; migrations as versioned migration classes applied in order; validation through the model's validations and the framework's form objects; sessions in the framework's own session store with the same cookie flags; server-rendered views; the test runner is the framework's own | `references/backend-architecture.md`, `references/authentication-and-rbac.md`, `references/database-design.md`, `references/payment-integration.md`, `references/application-security.md` |
| **MySQL** (database variant) | The schema's shape, the money model, the stock ledger, the order and payment state machines, the authorisation model, the security gate and the QA gate | There is no row-level security in the database, so ownership is enforced in the application layer on every query, and the report says "application-layer authorisation" rather than "row-level security". Constraints are still declared — `CHECK` on quantity and uniqueness on redemption and idempotency — and the migration tool is the one the framework uses | `references/database-design.md`, `references/supabase-security-and-architecture.md` for the equivalent constraints, `references/application-security.md` |
| **MongoDB** (database variant) | The domain model, the money model, the order and payment state machines, the authorisation model, the security gate and the QA gate | Documents instead of tables, and no row-level security: ownership is enforced in the application layer and stated as such in the report. Money is still integer minor units in a document field, never a floating number, and the stock ledger is still an append-only collection. Queries that would be joins become aggregation pipelines, and the pagination cap and index strategy from the requirements still apply | `references/database-design.md`, `references/supabase-security-and-architecture.md` for the equivalent constraints, `references/application-security.md` |

**Reading rule:** the adapter notes are not a substitute for the requirements. Read
`references/security-quick-gate.md` and `references/application-security.md` whatever
the framework. The matrix tells you where the implementation differs, not what is
required.

---

## Tier 3 handling

A Tier 3 build is allowed. It is also the build most likely to have a gap, because
none of the package's assumptions about the stack hold.

**Before you start:**

1. Write the adapter notes for this stack yourself. Map each control in
   `references/application-security.md` to the mechanism that implements it, and each
   commerce rule in `references/database-design.md` to the code that enforces it.
2. Identify the framework's own security defaults and decide, per default, whether to
   keep it or replace it. Defaults are not decisions.
3. Find the framework's equivalent of row-level security. If the stack has none, plan
   the application-layer equivalent and say so in the brief.

**While you build:**

4. Apply the same controls, in the same order of priority. The tier changes nothing
   about the threat model.
5. Run the security gate yourself, with commands that fit the stack. The gate is the
   list of things to prove; the commands are examples.
6. Keep the evidence. On an unfamiliar stack the evidence matters more, not less.

**In the report:**

7. Label the stack **"untested stack"** in the stack line of the report.
8. List what was verified, with the commands and their results.
9. List what was not verified, and why — no credentials, no environment, no access to
   the provider. An empty "not verified" list on an unfamiliar stack is a claim you
   should not make.
10. State the residual risk the unfamiliar stack adds. Name the specific mechanism you
    could not confirm.

**What never changes:** the requirements, the gate, and the honesty of the report.

---

## What "untested stack" means in a report

The label is a sentence, not a caveat. Use this exact template, filling the three
placeholders:

> The project was built on **[stack and version]**, which this skill does not specify
> and has not been exercised against. The requirements, architecture and commerce rules
> were applied as specified, and the following were verified: **[list the verified
> checks and their results]**. The following were not verified: **[list the unverified
> checks and the reason for each]**. The residual risk specific to this stack is
> **[name the specific unconfirmed mechanism]**.

**Checks that remain valid regardless of tier.** These five hold on every tier, and a
report may state them without qualification because they are properties of the build,
not of the stack:

| Check | Why it is tier-independent |
|---|---|
| **Price and total recomputation** | The server recomputes every total from the database in integer minor units. That is a property of the code, not of the framework |
| **Secret hygiene** | No credential in the source, in the client bundle, in the logs or in the git history; secrets named by variable and held in the environment |
| **Authorisation deny-by-default** | Every protected route denies until a permission check passes; every user-owned query carries an ownership predicate |
| **No placeholder content** | No filler copy, no sample data in a production build, no unresolved markers, every image with alt text, every control with a label |
| **Honest reporting** | The report separates implemented, tested, unverified and known gaps, and claims nothing it did not measure |

**What the tier changes in the wording:** on Tier 1 and Tier 2 you may say the build
was exercised against a specified stack with named commands. On Tier 3 you say it was
built on an untested stack, and you name what that leaves unproven.
