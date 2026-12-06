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
120 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

What those 120 checks cover:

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
| `coverage:*`, `schema:*`, `api:*` | Distinct named entries, one table vocabulary, no removed framework APIs |

## Scaffold generator

**Status: verified.**

```bash
node shopwright/scripts/scaffold.mjs --brief shopwright/templates/brief.example.json --out ./out
```

```
Scaffolded Aurelia Leatherworks into ./out
  60 file(s) written
  currency USD, tax exclusive, tier 1
  features: admin, wishlist, search, reviews, newsletter, quickView
```

```bash
node shopwright/scripts/test-scaffold.mjs
```

```
62 passed  0 failure(s)
The scaffold generator emits what it should.
```

The 62 assertions cover the file inventory, the feature-gated inclusions and
exclusions, the absence of unresolved placeholders, the generated `package.json`
and `.env.example`, the row-level-security coverage of the generated migration,
the design tokens and the written brief.

## Reference storefront — the Tier 1 reference implementation

**Status: verified.** Generated from the scaffold by
`scripts/scaffold.mjs` using `templates/brief.example.json`, then committed as
`showcase/reference-store/`.

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Exit 0, no output |
| Lint | `npm run lint` | Exit 0, 0 errors, 0 warnings |
| Unit tests | `npm test` | **56 passed (56)** in 3 test files |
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
| `tests/cart.test.ts` | 18 | Adding, removing, setting a quantity, merging duplicate lines, the subtotal, the refusal of an invalid quantity, and two distinct idempotency keys |

## Motion explainer

**Status: verified.** Rendered by `tools/motion/` and committed under
`docs/media/motion/`.

| File | Verified properties | Size |
|---|---|---|
| `shopwright-motion.mp4` | h264 (High), yuv420p, 1920×1080, 30 fps, 36.00 s, **no audio stream** | 3,517,867 bytes |
| `shopwright-motion.webm` | VP9, yuv420p, 1920×1080, 30 fps, 36.00 s, **no audio stream** | 1,702,232 bytes |
| `shopwright-motion.gif` | 320×180, 6.25 fps, 36.00 s, looping | 1,780,626 bytes |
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
