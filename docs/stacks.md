# Stack tiers

What a tier means, which tier the skill assumes, and what each tier does and does not
guarantee.

The tiers exist so the completion report can be honest. A report that says
"Next.js and PostgreSQL, tested" and a report that says "Django, untested" are both
true statements — but they are not the same promise, and the report has to make the
difference visible.

---

## The three tiers at a glance

| | Tier 1 | Tier 2 | Tier 3 |
|---|---|---|---|
| **Status** | Fully specified and exercised by CI | Specified in requirements, with adapter notes | Allowed |
| **Stacks** | Next.js, TypeScript, PostgreSQL or Supabase | Laravel, Django, Express, NestJS, Rails, MySQL, MongoDB | Anything else |
| **Project layout** | Specified | Not specified | Not specified |
| **Migrations and row-level security** | Specified, with the SQL patterns | The requirements are specified; the SQL is written by the agent | Requirements only |
| **Payment adapter** | The interface is specified | The same interface, plus adapter notes | The same interface |
| **Authentication** | The session model is specified | Requirements only | Requirements only |
| **Test commands** | Specified | Requirements only | Requirements only |
| **What CI exercises** | The scaffold, the reference storefront, the showcase and the scenario applications | Nothing | Nothing |
| **The report must say** | "Tier 1" | "Tier 2 — adapter notes only" | **"untested stack"** |

---

## Tier 1 — fully specified and tested

**The stack.** Next.js at the current stable release, with the App Router, React at
the current stable release, TypeScript in strict mode, Tailwind CSS at the current
stable release with CSS-first tokens, and PostgreSQL — either a hosted Supabase
project or a local server.

**What "specified" means.** For this tier the skill does not leave the important
decisions open:

| Area | What is fixed |
|---|---|
| Layout | `src/app` with route groups, `src/components`, `src/lib`, `src/styles`, `db/migrations`, `tests` |
| Styling | One token file, mapped into the theme. No per-component colour values |
| Data | SQL migrations applied in filename order, in `db/migrations` |
| Row-level security | Every table gets an explicit policy with a `with check` clause. A policy per table is generated from a table list |
| Money | Integer minor units plus a currency code, never a float |
| Authentication | A session cookie carrying a random token; only the hash is stored; rotation on login and on privilege change |
| Authorisation | A role and permission matrix, enforced server-side on every action, with the table behind it |
| Payments | One adapter interface, a hosted-checkout reference, and a webhook contract with signature verification and idempotency |
| Migrations in release | Applied before the new code serves traffic, and backwards compatible with the code still running |
| Tests | `typecheck`, `lint`, `test` and `build` are the four gates |

**How to resolve the versions.** Never write a version literal into a document. Run
`npm view next version`, `npm view react version` and the rest, pin the resolved
versions in the project's lockfile, and record them in the completion report.

**Why this is the default.** It is the only tier the skill's own continuous
integration exercises. The scaffold generator emits this shape, the reference
storefront in `showcase/reference-store/` is built from it, and CI runs its
typecheck, lint, unit tests and production build on every push.

---

## Tier 2 — stack-neutral requirements with adapter guides

**The stacks.** Laravel, Django, Express, NestJS, Rails, MySQL and MongoDB.

**What does not change.** The security requirements, the commerce rules, the money
rules, the order state machine, the authorisation model, the accessibility targets,
the SEO requirements and the release gate are **identical**. A Tier 2 build is not a
different product with different rules; it is the same product on a different
framework.

**What changes.** Only the implementation notes:

| Stack | The adapter notes |
|---|---|
| Laravel | Eloquent models map one-to-one onto the canonical table names. Policies stand in for row-level security, with database-level checks where the engine supports them. Form requests are the validation boundary. Queue workers replace the job runner |
| Django | Models and migrations map onto the same schema. Managers are the service layer. Django's permission framework is the authorisation layer, and it must be checked in the view as well as the template |
| Express | It is a library, not a framework: the router, the body parser, the validation layer and the migration tool are all chosen separately. The service layer and the validation boundary are the parts that matter |
| NestJS | Modules map onto the service layer. Guards are the authorisation boundary, and they must run before the handler, not inside it |
| Rails | Active Record and the migration DSL map onto the canonical schema. The controller is thin; the model carries the rules. `before_action` is the authorisation point |
| MySQL | The canonical schema needs adapting: no row-level security, so authorisation is enforced in the service layer and the application connects as a restricted user. Money is `BIGINT` minor units, never `DECIMAL` for a float value |
| MongoDB | Document shape is flexible but the canonical vocabulary still applies. Transactions replace the single-statement conditional decrement, and they must be used — a read-then-write reintroduces the oversell |

**The one non-negotiable.** In Tier 2 the database cannot enforce row-level
isolation, so the **service layer** must. That means every query that returns a
customer's data goes through a function that takes the caller's identity and filters
on it. A repository method that takes only a primary key is a leak waiting for a
caller.

---

## Tier 3 — allowed, untested

Anything else is allowed. A Ruby on Rails API, a Django and Vue shop, a Go
server-rendered storefront — all fine.

**What the report must say.** The literal phrase **"untested stack"**, in the stack
field, plus a list of what was and was not verified. Not "we used Rails". Not
"Rails is supported". The phrase and the list.

**What still applies.** These checks do not depend on the stack, and they still have
to be true:

1. The server recomputes every price, discount, tax, shipping and stock figure.
2. Money is integer minor units with a currency code.
3. Order creation is idempotent.
4. Secrets are not in the repository, and not in the client bundle.
5. Authorisation is denied by default and enforced on the server.
6. There is no placeholder content in the shipped build.
7. The report is honest about what was not verified.

**What the skill cannot promise.** It cannot promise the build passes, that the
framework's current API matches the reference, or that a third-party integration
works. It will read the framework's current documentation and adapt — but reading
documentation is not the same as running the tests, and the report must not
pretend otherwise.

---

## Choosing a tier

Apply these rules in order:

1. **Did the user name a stack?** Use it. Move to the tier that stack belongs to.
2. **Did the user name a database?** Use it. If it is not PostgreSQL, the tier is 2 or 3.
3. **Is the request for e-commerce with no stack constraint?** Tier 1. This is the
   default and it is the right one.
4. **Is the stack on the Tier 2 list?** Tier 2, with the adapter notes for that stack.
5. **Anything else?** Tier 3, labelled as untested.
6. **Does the project already exist?** Respect the existing stack. The tier describes
   what the skill may claim, not what it must build. An existing project on an
   unusual stack is Tier 3 by definition, because the skill has not run its gates
   against it.

Record the tier and the reason in the project brief.

---

## What "untested stack" means in a report

Use this sentence, adapted with the real numbers:

> The stack is **[stack name]**, which is outside the specified and tested tiers.
> The requirements in `references/security-quick-gate.md` and the module
> specifications were applied to the extent they do not depend on the framework.
> **[N]** of **[M]** gates were run and passed: **[list them]**. The following were
> **not verified**: **[list them]**. This project is an **untested stack** and the
> skill makes no claim about the parts that were not run.

**The rule that makes this useful.** The list of unverified items is never empty.
If you cannot write that list, you have not been honest about what you did, and the
report is not finished.
