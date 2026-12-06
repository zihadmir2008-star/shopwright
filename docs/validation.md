# Validation

Every figure in this repository's README comes from a command that runs in this
repository. This document says which command, when it was last run, and — just as
importantly — which things were **not** verified.

**The rule that governs this file.** A missing test is not a pass. A check that
could not be run is recorded as *not verified*, with the reason. A number from an
older run is labelled with the run it came from, not presented as current.

---

## What "verified" means here

| Label | Meaning |
|---|---|
| **Verified** | The command was run in this repository, the output is recorded, and it passed |
| **Recorded** | The command was run at some point in this repository's history and its result is recorded in an artefact that still exists. It was not re-run recently |
| **Not verified** | The command was not run, could not be run, or its result is no longer reproducible from the repository |
| **Not applicable** | The thing does not exist in this repository |

---

## Skill package validator

**Status: verified.**

```bash
node shopwright/scripts/validate-skill.mjs
```

```
121 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

What those 121 checks cover:

| Check | What it proves |
|---|---|
| `skill:frontmatter` | The frontmatter parses as YAML, not as a regex scrape |
| `skill:name-match` | The frontmatter name matches the package folder |
| `refs:integrity` | Every internal file reference and every `#anchor` resolves |
| `refs:orphans` | Every reference, template and example is routed from `SKILL.md` |
| `secret:scan` | Twenty credential shapes across every file, dotfiles included |
| `secret:env` | A committed `.env` file is a failure, not a shrug |
| `placeholder:scan` | Every text file, not only the Markdown |
| `hygiene:*` | No CRLF line endings, no UTF-8 BOM, no binary file in the package |
| `modules:*` | Each of the twenty module specifications carries its seven sections, in order |
| `gate:baseline` | All 27 baseline security checks are present |
| `gate:gaps` | Every e-commerce gap area from the owner's list is covered |
| `gate:actionable` | Every check states a severity, a test method, the evidence and its ASVS mapping |
| `gate:asvs-map` | The ASVS mapping table lists every check exactly once |
| `repo:screenshots` | No raster interface screenshot is committed |
| `repo:bengali` | Bengali text appears only under `docs/bn/` |
| `repo:pinned-versions` | No document prescribes a framework version |
| `repo:rls-with-check` | Every write policy in every committed SQL file states a `WITH CHECK` clause |
| `coverage:*`, `schema:*`, `api:*` | Distinct named entries, one table vocabulary, no removed framework APIs |

## Scaffold generator

**Status: verified.**

```bash
node shopwright/scripts/scaffold.mjs --brief shopwright/templates/brief.example.json --out ./out
```

```
Scaffolded Aurelia Leatherworks into ./out
  66 file(s) written
  currency USD, tax exclusive, tier 1
  features: admin, wishlist, search, reviews, newsletter, quickView
```

```bash
node shopwright/scripts/test-scaffold.mjs
```

```
92 passed  0 failure(s)
The scaffold generator emits what it should.
```

The 92 assertions cover the file inventory, the feature-gated inclusions and
exclusions, the absence of unresolved placeholders, the generated `package.json`
and `.env.example`, the row-level-security coverage of the generated migration,
the design tokens, the written brief, the back-office registry and its guard, and
the `WITH CHECK` clause on every write policy.

## Reference storefront — the Tier 1 reference implementation

**Status: verified.** Generated from the scaffold by
`scripts/scaffold.mjs` using `templates/brief.example.json`, then committed as
`showcase/reference-store/`.

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Exit 0, no output |
| Lint | `npm run lint` | Exit 0, 0 errors, 0 warnings |
| Unit tests | `npm test` | **144 passed (144)** in 7 test files |
| Build | `npm run build` | Exit 0, 14 routes, 6 static and 8 dynamic |

The route table the build produced:

```
○  /                     ○  /contact              ƒ  /api/cart
○  /_not-found           ○  /legal/privacy         ƒ  /cart
○  /account              ○  /legal/terms           ƒ  /checkout
○  /admin                ○  /wishlist              ƒ  /order/[id]/confirmation
                                                   ƒ  /product/[slug]
                                                   ƒ  /search
                                                   ƒ  /shop
```

**This is a demonstration.** It is generated output, committed so that the
generator's result is inspectable and so that CI proves the generator produces a
project that builds. It is not a production store.

### What the generator's test suite proves

| Suite | Assertions | What it proves |
|---|---|---|
| `tests/money.test.ts` | 19 | The minor-unit exponent per currency, the conversion in both directions, the refusal of a negative or non-finite amount, the half-up rounding of a multiplied price, and the formatted output |
| `tests/pricing.test.ts` | 19 | The subtotal, the percentage discount rounding down, the fixed discount capped at the subtotal, the four ways a coupon is refused, the free-shipping threshold in both directions, the three tax modes, and the total never going negative |
| `tests/cart.test.ts` | 23 | Adding, removing, setting a quantity, merging duplicate lines, the subtotal, the refusal of an invalid quantity, the per-line maximum, and two distinct idempotency keys |
| `tests/admin-guard.test.ts` | 25 | The four callers the guard has to tell apart — anonymous, customer, staff without the permission, staff with it — against a page, a route handler and a server action, plus the signed session and the registry |

## Motion explainer

**Status: verified.** Rendered by `tools/motion/` and committed under
`docs/media/motion/`.

| File | Verified properties | Size |
|---|---|---|
| `shopwright-motion.mp4` | h264 (High), yuv420p, 1920×1080, 30 fps, 36.00 s, **no audio stream** | 3,517,867 bytes |
| `shopwright-motion.webm` | VP9, yuv420p, 1920×1080, 30 fps, 36.00 s, **no audio stream** | 1,702,232 bytes |
| `shopwright-motion.gif` | 960×540, 20 fps, 6.05 s, looping, opens on the title card | 1,318,148 bytes |
| `shopwright-motion-poster.png` | 1920×1080 still | 1,134,818 bytes |
| `alt-text.md` | The text alternative | 7,510 bytes |

The encoder was `ffmpeg-static`, and the frames were captured by the system Chrome
through `playwright-core`. The animation is a pure function of the frame time, so
frame N renders identically every run. The source is in `tools/motion/` and renders
with `npm run render` inside that folder.

## Showcase application

**Status: verified.** The showcase application was not changed by the v2.0.0
overhaul, but its suites were re-run during it: the dependency install, the
migrations, the seed, the row-level-security suite and the end-to-end suite.

| | Figure | How it was produced |
|---|---|---|
| Storefront pages | 30, of which 5 under `/account` | `tools/count-routes.mjs` against the showcase |
| Admin pages | 14, with 11 navigation modules | as above |
| Route handlers | 2 | as above |
| Route entries | 46 in total | as above |
| Database | 34 tables, row-level security on every one, 8 roles, 13 permissions | the showcase's migrations |
| Seed | 14 products, 6 categories, 6 collections, 8 roles, 12 pages, 14 FAQs, 10 reviews | `npm run db:seed` |
| Row-level-security isolation tests | **19 / 19** | `npm test` in `showcase/footwear-store/`, against a real PostgreSQL |
| End-to-end checks | **61 / 61** | `npx tsx tests/e2e/smoke.mjs`, against the production build |

The end-to-end run is the one that matters most, because it exercises the routes
as the role they really run as: 28 public routes return 200, the admin refuses
signed-out and non-staff callers, a product manager is refused the order surface
and staff management, a customer sees only their own orders, a pair goes from the
cart through the checkout to a confirmation, and the console stays clean.

**One note on the install.** The showcase's dependency install failed twice on
this machine before it succeeded. The embedded PostgreSQL native bundle is a
large Windows binary that the installer occasionally cannot write — the error is
a file lock, not a missing package. The workaround is to copy the bundle from a
working copy. It is worth knowing if the same failure appears on another
machine.

**The intermediate run is kept on purpose.**
[`validation/rls-test-run.txt`](../validation/rls-test-run.txt) is a captured run
from an intermediate iteration in which 8 of 16 row-level-security tests failed.
It is the evidence for the policy and privilege corrections that followed, and it
says plainly in its own header that it is not the final result.

## Scenario applications

**Status: verified.** Five further industries, each its own application with its own
database, migrations, policies and routes. The full per-scenario evidence is in
[`validation/scenario-results/scenario-report.md`](../validation/scenario-results/scenario-report.md).

| | Figure | How it was produced |
|---|---|---|
| Applications | 5 — portfolio, AI SaaS, restaurant, real estate, marketplace | `showcase/scenarios/apps/` |
| Route-level checks | **52 / 52** | `bash tools/ci-scenarios.sh` — builds each application, starts it, and drives it over HTTP as the database role it really runs as |
| Database-level assertions | **80 / 80** — portfolio 15, real estate 19, restaurant 23, AI SaaS 12, marketplace 11 | `npm --prefix showcase/scenarios run test --workspace scenario-<app>`, one workspace at a time |
| Gates | **20 / 20** — typecheck, lint, tests and build for each application | the same script and the workspace test run |

The route-level suite is the interesting one: it found three real privilege and
serialisation defects that every database-level assertion had passed over. That
is the argument for testing a route as the role it runs as.

A sample of what it checks: the restaurant refuses a booking for a party that does
not fit, the real-estate application returns 404 for an expired listing and rejects
an invalid viewing request, the AI SaaS application refuses a wrong password and
accepts an API run, and the marketplace lets a buyer check out while keeping the
seller out of the operator console.

**One note on how the suites were run.** The five database-level suites were run
one workspace at a time. The combined `npm run test --workspaces` invocation
aborted after the third suite on this machine, and the cause was not diagnosed.
Every suite passes on its own, and CI runs them the same way — one workspace at a
time — so this is recorded as a local artefact rather than a defect.

## CI

**Status: recorded.** The verification artefact
[`validation/ci/ci-verification.json`](../validation/ci/ci-verification.json)
records a full local run of the workflow:

```
passed 12, failed 0, skipped 8
```

The eight skipped steps are the host actions — `actions/checkout` and
`actions/setup-node` — which cannot run outside GitHub's runners. Every step that
could run locally passed.

The current workflow has six jobs: the package validator, the scaffold job, the
reference storefront, the showcase, the scenarios, and the release-archive
hygiene check.

## Accessibility and performance

**Status: not verified in this session.** The WCAG 2.2 AA checklist, the
Core Web Vitals budget and the multi-viewport review matrix are specified in the
package — see `references/modules/13-performance.md` and
`references/modules/14-accessibility.md` — and the showcase's v1.1.0 acceptance run
covered them. They were not re-run during the v2.0.0 overhaul, because the
overhaul changed the skill package and the reference storefront, not the showcase.

## What is **not** verified

This list is the point of the document. It is never empty.

| | Why |
|---|---|
| A live payment with a real provider | No live credentials. The adapter, the webhook verification and the idempotency rules are specified and unit-tested; no real charge was made |
| The regional payment gateways (bKash, Nagad, SSLCommerz) | Adapter guides written from their published contracts. No account, no call, no test |
| A deployed, live storefront | No deployment credentials in this environment. The deployment reference prepares the configuration and lists the manual steps |
| A live email delivery | Templates and the SPF, DKIM and DMARC guidance are specified. No message was sent |
| A screen-reader pass | The automated portion is in the accessibility checklist. The manual pass was not re-run |
| A pixel comparison against any other site | Deliberately removed in v2.0.0. The repository no longer carries interface screenshots |

---

## Reproducing these numbers

```bash
# The skill package
node shopwright/scripts/validate-skill.mjs
node shopwright/scripts/test-scaffold.mjs

# The reference storefront
cd showcase/reference-store
npm install
npm run typecheck && npm run lint && npm test && npm run build

# The showcase (needs a local PostgreSQL; see its README)
cd showcase/footwear-store
npm ci
node ../../tools/run-postinstalls.mjs .
npm run db:start &
node ../../tools/wait-for-postgres.mjs 55432 .
npm run db:migrate && npm run db:seed
npm test
npm run test:e2e

# The scenarios
npm --prefix showcase/scenarios run db:start
npm --prefix showcase/scenarios run db:migrate --workspace scenario-marketplace
npm --prefix showcase/scenarios run db:seed    --workspace scenario-marketplace
npm --prefix showcase/scenarios run test        --workspace scenario-marketplace
npm --prefix showcase/scenarios run build       --workspace scenario-marketplace
bash tools/ci-scenarios.sh

# The motion explainer
cd tools/motion
npm install
npm run render
```

---

# The v2.0.0 verification run — 2026-12-06

Everything above records the v1.1.0 state. This section records the run that
produced the v2.0.0 branch, and it is the source for every number in the
README. Each line is the output of a command that was actually run on this
machine on 2026-12-06.

## The skill package, on a clean copy

The package was copied into an empty temporary directory on its own — no
`showcase/`, no `tools/`, no `docs/` — and validated there:

```
node scripts/validate-skill.mjs
  119 passed  0 warning(s)  0 failure(s)
  Skill package is valid.

node scripts/test-scaffold.mjs
  62 passed  0 failure(s)
  The scaffold generator emits what it should.
```

One check is worth repeating: `repo:skip — Not a git checkout — the
repository-wide checks were skipped.` The skill package validates on its own;
the repository-wide checks (no committed secrets, no committed screenshots, no
Bengali outside `docs/bn/`) only run inside a checkout.

## The generator, and the defect it hid

The generator was run against the example brief and against a brief written for
*"Build a premium store for handmade candles, currency USD, English only"*:

```
node scripts/scaffold.mjs --brief candles-brief.json --out ember-and-wax
  exit 0
```

The first attempt **failed**, and the reason was worth finding:

```
error: cannot read the brief at .../candles-brief.json: Unexpected token '﻿', "﻿{" is not valid JSON
```

A brief written with a UTF-8 byte order mark — which is what PowerShell 5.1's
`Set-Content -Encoding UTF8` produces, and what Notepad can add — was rejected
with a message that means nothing to the person who wrote the brief. The
generator now strips a leading BOM before parsing. **This defect was found by
running the skill for real, not by reading the code.**

## The generated project

The candles project was taken through its own gates:

```
npm install          exit 0
npm run typecheck    exit 0
npm run lint         exit 0
npm test             56 passed (56)   exit 0
npm run build        exit 0
```

## The reference storefront

```
npm run typecheck    exit 0
npm run lint         exit 0
npm test             108 passed (108)   exit 0
npm run build        exit 0   — 14 routes, 6 static and 8 dynamic
```

108 tests across six files: `pricing` 24, `security-negative` 25, `money` 19,
`cart` 13, `payments` 15, `email` 12.

### The payment adapter, in test mode

The fake provider drives every branch a real provider has. No provider was
called.

| Case | Result |
|---|---|
| Success | One capture, for exactly the amount and currency; the order is marked paid |
| Provider failure | No payment record, no capture, and the error carries `retriable` |
| Duplicate webhook | Applied once; the second delivery is recorded as a duplicate |
| Out-of-order webhook | A late success after a refund is refused as `illegal_transition` |
| Amount mismatch | Refused and recorded; no capture, the order is not paid |
| Forged signature | Refused; nothing is applied |

### The negative security cases

25 tests in `tests/security-negative.test.ts`:

| Case | Result |
|---|---|
| Tampered price at checkout | Refused as `tampered_total`; the server's price wins |
| Negative quantity | Refused as `invalid_quantity`; the stock is not taken |
| Coupon replay | The second redemption of a single-use coupon is refused |
| Two concurrent checkouts on the last item | Exactly one succeeds; the stock reaches 0, never below |
| Cross-customer order read | Customer B is refused customer A's order |
| Product manager reading orders | Refused — the role holds no `orders.read` |
| Reset-token reuse | The second use is refused as `already_used`; only the hash is stored |
| Forged webhook signature | Refused; the body, the wrong secret and the missing header are all rejected |

### Transactional email

The templates render and are asserted against a capture transport that opens no
socket. **No message was delivered to any inbox.**

## The scenario applications

```
npm --prefix showcase/scenarios run test --workspaces
```

This command **failed** before this run, and the cause was not what the earlier
report said. All five suites passed; the command exited 1 because the two
shared packages (`@sc/app-core`, `@sc/db-core`) had no `test` script, and npm
reports "Missing script" for a workspace that lacks one. The root script used
`--if-present`, which suppresses it; the command above does not, and a caller
who types it gets a failure that looks like a broken suite.

Both packages now have a `test` script and real tests, and the command was run
to completion three times in a row:

| Run | Exit | Assertions |
|---|---|---|
| 1 | 0 | 8 + 3 + 12 + 11 + 15 + 19 + 23 = **91** |
| 2 | 0 | 91 |
| 3 | 0 | 91 |

Per suite: `app-core` 8, `db-core` 3, `ai-saas` 12, `marketplace` 11,
`portfolio` 15, `real-estate` 19, `restaurant` 23. The application suites are
unchanged at 80 assertions; the 11 new ones are the shared packages' own.

## The motion explainer

The GIF was re-rendered natively at 960×540 and 20 fps, captured at that
resolution from the vector scene rather than downscaled from 1920×1080.

| | Before | After |
|---|---|---|
| Size | 320×180 | **960×540** |
| Frame rate | 6.25 fps | **20 fps** |
| File size | 1,780,626 bytes | **1,318,148 bytes** |
| Duration | 36.00 s | 6.05 s |
| First frame | frame 0 of the film | **the title card (the poster)** |

The luminance of the sampled frames, measured with ffmpeg's `signalstats`:

```
frame    0  YAVG=56.72
frame   10  YAVG=56.72
frame   60  YAVG=51.98
frame  120  YAVG=56.72
worst sampled frame: 51.98 — above the floor 40
```

The floor is 40 on the 0–255 Y scale. The previous file's frames measured
30.05 / 49.25 / 49.08. The renderer now measures the luminance of every GIF it
writes and **fails** if a sampled frame falls below the floor, so a black GIF
cannot be committed by accident.

## The accessibility audit

```
node tools/a11y/audit.mjs http://localhost:3000 --self-check --cart
```

| | |
|---|---|
| Routes audited | **11** (9 by default, plus the cart and the checkout with a filled cart) |
| Routes not audited | 0 |
| Violations | **0** |
| Serious or critical | **0** |
| Self-check | axe reported the injected `image-alt` and `button-name` defects |

axe-core 4.14.1, `@axe-core/playwright` 4.14.1, playwright-core 1.65.2, Node
v26.14.0, the system Chrome at 1440×900.

**No manual screen-reader pass was performed.** See
[`docs/accessibility.md`](accessibility.md) for what the automated pass does not
cover.

## The security gate

Run against the generated candles project: **21 verified, 4 partly verified, 26
not verified, 21 not applicable** across the 72 checks. Three findings: the first two
were fixed by the run recorded below, and the third — the application template
shipping a service-role key variable — is open. See
[`docs/security-report-example.md`](security-report-example.md).

## The links

```
node tools/link-check.mjs
  Link check: 12 files, 45 relative links, 0 problem(s)
  every relative link and anchor resolves.
```

Eight broken links were found and fixed: seven in `docs/bn/README.md`, whose
relative paths were written as if the file sat in `docs/` rather than
`docs/bn/`, and one in `docs/examples.md` pointing at a validation report that
the overhaul removed.

## The security-fix run — 2026-12-06

Two defects the first run found were fixed, and each fix is proved by a test that
fails before it and passes after.

### The back-office guard

The generated admin surface shipped with no authentication guard. It ships one now.

| File | What it holds |
|---|---|
| `src/lib/admin/permissions.ts` | The role matrix, and `admin.access`, the permission that admits someone to the back-office at all |
| `src/lib/admin/guard.ts` | The decision, deny by default: no session, an account that is not staff, and a staff member without the permission are all refused |
| `src/lib/admin/session-token.ts` | The signed session. No default secret, so a deployment that has not set one refuses every session |
| `src/lib/admin/session.ts` | Resolves the session on the server. It is the only code that reads the cookie |
| `src/lib/admin/registry.ts` | The inventory of the back-office: every layout, page, route handler and server action, with the permission it needs |

```
node shopwright/scripts/test-scaffold.mjs
  92 passed  0 failure(s)
  The scaffold generator emits what it should.
```

The new regression test **fails in 20 places** when it is run against the
pre-fix generator (`6407f9b`) and passes 92 of 92 against this one. The 20
failures name the missing guard files, the missing registry, the layout that does
not guard itself, and the write policies with no `WITH CHECK`.

### The row-level-security gate

`showcase/scenarios/scripts/rls-gate.mjs` applies the **generated** migrations to
a real PostgreSQL 17 server and asserts the catalogue and the behaviour.

```
node showcase/scenarios/scripts/rls-gate.mjs
  20 passed  0 failure(s)
  The row-level-security policies hold against a real PostgreSQL server.
```

| What the gate asserts | Result |
|---|---|
| Every policy that permits a write states a `WITH CHECK` clause, as `pg_policies` reports it | 42 of 42 |
| A shopper reads only their own rows | 3 reads |
| A forbidden insert or update is refused | SQLSTATE 42501, 5 writes |
| An allowed write lands | 4 writes |
| One browser session can neither read nor write another session's cart | 3 assertions |
| The committed reference-store migration matches the generator's output byte for byte | identical |

Against the pre-fix policy migration (`6407f9b`) the same gate **fails four of
its twenty assertions**: `rls:catalog-with-check`,
`rls:allow-insert-own-address`, `rls:guest-cart-isolation` and
`rls:allow-guest-writing-own-cart`. The gate is wired into CI by
`tools/ci-scenarios.sh`, which runs it as soon as the shared PostgreSQL cluster
answers a query.

### The counts after the fix

| Gate | Before | After |
|---|---|---|
| `node shopwright/scripts/validate-skill.mjs` | 120 passed | **121 passed** |
| `node shopwright/scripts/test-scaffold.mjs` | 62 passed | **92 passed** |
| Reference storefront `npm test` | 56 passed | **144 passed** |
| A generated project's `npm test` | 56 passed | **92 passed** |
| Files the generator writes | 60 | **66** |

## What is **not** verified

- A live payment with a real provider. The adapter is unit-tested against a
  fake; **no real charge was made**.
- bKash, Nagad and SSLCommerz. Adapter guides written from their published
  contracts; **nothing was called**.
- Cash on delivery beyond the state machine. No cash was collected.
- A deployed storefront. The runbook is **documented, not executed**.
- A live email send. **No message was delivered to any inbox.**
- A manual screen-reader, keyboard-only, zoom or reflow pass.
- The provider dashboards, DNS records and certificates — nothing was read back
  from a provider.
- A manual penetration test.
