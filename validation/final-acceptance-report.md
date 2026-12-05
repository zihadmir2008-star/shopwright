# Final acceptance report

**Project:** `universal-premium-web-architect` v1.1.0
**Date:** 2026-12-01
**Scope:** full build, verification, refinement and release of an agent skill,
using a complete production website as the proof.

This report separates **what was built** from **what was verified** from
**what was not done**. Where a target was missed, the miss is stated with its
number.

---

## 1 · Summary

| | |
|---|---|
| Skill package | 39 files — 21 references, 7 templates, 6 examples, 1 validator, `SKILL.md`, `README.md`, `CHANGELOG.md`, `LICENSE` |
| Skill validator | **65 passed, 0 warnings, 0 failures** on the package and on the extracted v1.1.0 archive |
| Showcase application | Next.js 16 / React 19 / Tailwind 4 / PostgreSQL 19 — 36 public + account routes, 13 admin modules |
| Database | 34 tables, RLS on every table, 8 roles, 13 permissions |
| RLS tests | **19 / 19 passing** against a real PostgreSQL 19 |
| End-to-end tests | **61 / 61 passing** |
| Scenario applications | 5 further apps — portfolio, AI SaaS, restaurant, real estate, marketplace — **80 / 80 assertions, 20/20 gates** |
| Visual comparison | 25 matched-viewport pairs, **mean rubric score 83 / 100** (two comparison runs) |
| Visual similarity target (≥ 90) | **Not met on any of the 5 pages** — shop and product are closest at 89 (§4) |
| GitHub release | **Not published** — see §6 |

---

## 2 · Phase-by-phase

| Phase | Status | Evidence |
|---|---|---|
| 0 · Discovery and safety | ✅ Complete | All 36 original files read; original validator run (56/0/0); v1.0.0 ZIP extracted and re-validated in a scratch directory; v1.0.0 left byte-identical (36 files, still 56/0/0) |
| 1 · Install and use the skill | ✅ Complete | The skill was used to build the showcase in this repository; progressive disclosure implemented via the `SKILL.md` routing table |
| 2 · Reference audit | ⚠️ Partial | NutroBite inspected in a real browser with measured geometry; audit and design specification written; **REA and Craft Anything were not executed** (§5) |
| 3 · Main website | ✅ Complete | 36 routes; catalogue, product, cart, checkout, account, wishlist, search, 12 content pages |
| 4 · Admin | ✅ Complete | 13 modules, 8 roles, server-enforced; refusal paths verified by the E2E suite |
| 5 · Backend, database, security | ✅ Complete | Migrations, RLS, session auth, server-authoritative money, 19 isolation tests |
| 6 · Visual comparison | ✅ Complete | 25 pairs × 2 runs, side-by-side composites, difference maps, scored rubric — **mean 83/100, below the 90 target** (§4) |
| 7 · Multi-industry scenarios | ✅ Complete | Five applications built in `showcase/scenarios/` — **80/80 assertions, 20/20 gates**; 40 screenshots; per-scenario evidence in `validation/scenario-results/scenario-report.md` |
| 8 · Automated QA | ✅ Complete | Typecheck clean, lint clean, 19 unit/integration, 61 E2E, production build verified |
| 9 · Skill refinement | ✅ Complete | 13 content defects and 16 validator weaknesses fixed; `references/runtime-fallbacks.md` added; **8 further runtime findings from the scenario run folded back in**, plus two new worked examples |
| 10 · Release package | ✅ Complete | `universal-premium-web-architect-v1.1.0.zip`, 39 files, validator passes on the extracted copy |
| 11 · GitHub release | ❌ Blocked | No credentials and no usable GitHub tooling in this environment (§6) |
| 12 · Final audit | ✅ Complete | This report |

---

## 3 · Verification evidence

All figures below are copied from command output, not estimated.

### 3.1 Skill package validator

```
$ node universal-premium-web-architect/scripts/validate-skill.mjs
65 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

Run against the **extracted** v1.1.0 archive as well:

```
$ node /tmp/pkg/universal-premium-web-architect/scripts/validate-skill.mjs
65 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

The v1.0.0 package, untouched, still passes with its own validator:

```
$ node universal-premium-web-architect/scripts/validate-skill.mjs
56 passed  0 warning(s)  0 failure(s)
```

### 3.2 Row-level security

```
$ npx vitest run tests/rls.test.ts
 Test Files  1 passed (1)
      Tests  19 passed (19)
```

The tests assert refusals, not just successes:

- an anonymous visitor reads **0** orders and **0** addresses;
- customer A sees only their own orders; customer B sees only theirs;
- customer A **cannot** insert an address owned by customer B;
- customer A **cannot** delete customer B's address;
- support staff **cannot** write products;
- product managers **cannot** write orders and cannot read them;
- order managers **cannot** update inventory;
- product managers **can** update inventory;
- a customer **cannot** insert an order.

### 3.3 End to end

```
$ npx tsx tests/e2e/smoke.mjs
61/61 checks passed
```

Covers 29 public routes at 200, the admin refusing signed-out and non-staff
callers, a product manager being refused the order surface and staff
management, a customer seeing only their own orders, a pair being added to the
bag and taken through checkout to a confirmation carrying an order number,
and zero console errors.

### 3.4 Type and build

```
$ npx tsc --noEmit        → 0 errors
$ npm run lint             → 0 errors, 0 warnings
$ npm run build            → compiled successfully
```

The lint gate was not clean on the first run — it found four raw `<a href="/">`
breadcrumbs that Next.js requires to be `<Link>`, a `setState` inside an effect
in the quick view, and six unused imports. All thirteen were fixed; the numbers
above are from the final run.

### 3.5 Visual

25 pairs (5 pages × 5 viewports) at 1440×900, 1920×1080, 768×1024, 390×844
and 360×800, with side-by-side composites and pixel-difference maps. Full
rubric in [`visual-comparisons/comparison-report.md`](visual-comparisons/comparison-report.md).

Three composites and their difference maps are **committed** under
`docs/media/comparisons/` and shown in the README, so the comparison the brief
asks for is visible in the repository itself rather than only in a gitignored
folder. The reference screenshots belong to NutroBite and are included solely to
document the audit; no ownership of their assets, brand or content is claimed.

| Page | Pixel difference range | Rubric score |
|---|---|---:|
| Shop | 4.71 % – 13.22 % | **89** / 100 |
| Product | 8.07 % – 24.21 % | **89** / 100 |
| Account | 10.65 % – 38.17 % | **79** / 100 |
| Home | 23.52 % – 46.01 % | **82** / 100 |
| Cart | 44.54 % – 52.80 % | **78** / 100 |
| | | **mean 83** / 100 |

The scores above are from the **second** comparison run, after the layout
geometry was corrected so that every measured geometric property matches the
reference exactly (container 1190 px, sidebar 268 px, card image 201 × 201 px,
column pitch 221 px, product gallery 565 × 565 px). The first run scored a mean
of 82. The gain is real but small, and the reason is worth recording: the pixel
difference moved by less than a tenth of a point, because the pixel difference is
dominated by content and imagery, not by a ten-pixel container.

### 3.6 Animation asset

```
$ node tools/make-gif.mjs
captured 72 frames
source frame fingerprints: 72 distinct of 72
gifsicle reports 72 frames
file size: 1.64 MB
GIF magic: "GIF89a"
screen frame 0: 6268e640 ...
screen frame 4: a8e02c17 ...
GIF written with 72 frames, 1.64 MB, and it decodes and animates in a browser.
```

---

### 3.7 Multi-industry scenario suite

```
$ npm --prefix showcase/scenarios run test --workspaces
portfolio      15 passed (15)
ai-saas        12 passed (12)
restaurant     23 passed (23)
real-estate    19 passed (19)
marketplace    11 passed (11)
```

80 assertions across five separate applications, each with its own PostgreSQL
database, migrations, RLS policies, design system and routes. Each application
also passes `tsc --noEmit`, `eslint` and `next build` — **20/20 gates green**.

The assertions that carry the weight are the negative ones. Every suite fails if
the database contains a table belonging to a *different* archetype, so a generic
storefront cannot pass a portfolio's suite. And each suite proves the mechanic
its archetype demands:

| Application | The assertion that matters |
|---|---|
| AI SaaS | The quota is checked **before** the adapter runs; a refused run meters nothing; a `past_due` subscription falls back to the free allowance |
| Restaurant | Two guests racing for the last table — exactly one wins, and the slot is not oversold; the public role cannot read the guest book |
| Marketplace | One order spans two makers; the commission snapshot survives a later rate change; a dispute on one line leaves the other maker's ledger untouched |
| Real estate | Filter counts equal the result set; an expired listing is invisible to the public and still on the staff pipeline; one agent cannot read another's leads |
| Portfolio | The database contains no product, variant, cart, order, payment, coupon or inventory table at all |

Per-scenario evidence, including the blueprint selected, the references consulted,
the defects found and the limitations, is in
[`validation/scenario-results/scenario-report.md`](scenario-results/scenario-report.md).
40 screenshots are in `validation/scenario-results/screenshots/`.

### 3.8 CI workflow

The brief says the workflow must actually execute successfully before its badge is
presented as passing. `tools/verify-ci.mjs` reads
`.github/workflows/validate-skill.yml`, extracts every `run:` block and executes
it with bash exactly as a runner would — one source of truth, no copy of the
workflow to drift. The `uses:` steps are host actions and are reported as
skipped, not as passed. The full report is in
[`validation/ci/ci-verification.json`](ci/ci-verification.json).

**Running it found a real defect that would have failed on GitHub.**

```
$ node tools/verify-ci.mjs
=== job: validate ===
PASS  Validate the skill package
PASS  Check the package layout
PASS  Check for committed secrets
=== job: showcase ===
PASS  Install showcase dependencies
PASS  Typecheck
PASS  Unit and integration tests (RLS)
=== job: release ===
PASS  Validate the extracted release archive

7 passed, 0 failed, 6 skipped (host actions)
```

| # | Defect | Detection | Fix |
|---|---|---|---|
| 15 | The release archive was built with PowerShell's `Compress-Archive`, which writes ZIP entry names with **backslashes**. The format requires forward slashes. | The release job's `unzip` warned: `appears to use backslashes as path separators`, and `find /tmp/pkg -name validate-skill.mjs` then matched nothing, so the step exited 1 | `tools/package-skill.mjs` writes the archive itself, with forward-slash entry names, a fixed timestamp and sorted entries — so the archive is now portable **and reproducible** (two runs produce a byte-identical file) |
| 16 | The workflow waited for the database with `nc -z`, and `nc` is not present on every runner image | The local runner failed with `nc: command not found` | The wait now uses a one-line Node socket check, and Node is guaranteed because the job sets up Node first |

Two further failures in the local run were **Windows-only and not workflow
defects**: `npm ci` cannot delete `node_modules/@embedded-postgres/windows-x64`
while the local PostgreSQL server holds those binaries open (`EPERM: operation
not permitted, unlink`), and Git Bash has no `nc`. On a Linux runner neither
applies. The local verification was therefore re-run with the local database
stopped.

The archive is now re-checked independently of the workflow: it extracts to 39
files in the correct nested tree and the validator reports **65 passed, 0
warnings, 0 failures** on the extracted copy.

**The workflow has still never run on GitHub**, because the repository has not
been pushed (§6). No CI badge is claimed anywhere in this repository.

---

## 4 · Where the visual target was missed, and why

The brief asks for **≥ 90/100** on relevant public-facing pages. The measured
mean is **83**. The two closest pages reach 89; **no page reaches 90**.

The comparison was run **twice**. The second run followed a correction to the
layout geometry, which is worth reporting because of what it revealed. Before
the correction the container was 1200 px, the filter sidebar 280 px, the card
image 191 px, the column pitch 211 px and the product gallery 552 px — all close
to, but not equal to, the reference's 1190 / 268 / 201 / 221 / 565. After the
correction **every measured geometric property matches the reference exactly**.
The mean moved from 82 to 83, and the pixel difference moved by less than a
tenth of a point.

That is the honest result: **the remaining gap is not geometry.** It is content
and imagery, and the two causes below are stated rather than absorbed.

1. **Image composition — mean 7/10.** The reference's product grid imagery is
   150 × 150 SVG placeholders; its hero is one photographic WebP. The
   implementation uses **original vector product artwork** (35 illustrations,
   generated by `tools/generate-product-art.mjs`) because the account's image
   generator refuses to run: every request returns
   `402 — image generation needs at least 100 credits`. The artwork is original,
   consistent and legible, but it is not photography, and the rubric says so.
   **This is a credit limit, not a design decision** — it is the single largest
   remaining gap and it would close with a working image generator.
2. **Home, Cart and Account structure.** These carry materially **more**
   information than the reference (a category strip, a brand band, a resole
   band; a designed empty cart with a summary panel and a discount form; a
   sign-in page with register and password recovery). This is a product
   decision for a premium footwear storefront, not a fidelity shortcut, and it
   costs structure points.

An earlier draft of this report claimed the target was "met on 1 of 5 pages".
That was wrong — no page has ever scored 90 — and it is corrected here.

No page was scored above 90 on the strength of the reference's pixel
similarity. The pixel percentages and the rubric scores are reported
separately because they measure different things: one measures how different
the pictures are, the other how well the implementation reproduces the
reference's *design*.

Ten defects were found by the measurement and comparison process and fixed —
including three that were invisible in the UI and lived in the database or the
framework (a missing RLS read policy that made every size look sold out, a
trigger referencing a non-existent column, and a query missing its arguments).
The full list is in §4 of the [comparison report](visual-comparisons/comparison-report.md).

---

## 5 · What was not done

### 5.1 Multi-industry scenario slices — BUILT (Phase 7)

**Resolved.** The brief asks for runnable vertical slices in AI SaaS, Restaurant,
Marketplace, Real Estate and Portfolio. All five are now built as separate Next.js
applications in `showcase/scenarios/apps/`, each with its own database, migrations,
row-level-security policies, design system, routes and test suite.

**80 assertions, 20/20 gates green.** The evidence, the blueprint selected per
scenario, the references consulted, the defects found and fixed and the honest
limitations are in
[`validation/scenario-results/scenario-report.md`](scenario-results/scenario-report.md).
40 screenshots (desktop 1440×900 and mobile 390×844) are in
`validation/scenario-results/screenshots/`.

What is still *not* built: the remaining fifteen archetypes have blueprints and
acceptance criteria in the package, but no runnable application.

### 5.2 REA and Craft Anything — not executed (Phase 2)

Both tools were investigated and both were found to be reachable in principle:

- `rea-agents@7.0.0` resolves on npm; its MCP/CLI workflow requires an
  agent-side MCP registration that was not performed.
- Craft Anything is a Rust workspace requiring Rust ≥ 1.97, or a prebuilt
  release binary. Neither was provisioned in this environment.

Every reference finding in `validation/reference-audit/nutrobite-audit.md` was
therefore collected with **browser inspection and measured geometry**, which
is the documented fallback. No REA or Craft Anything output is claimed
anywhere in this repository.

### 5.3 Product photography — not produced (Phase 3)

The brief asks for "product photography". The implementation ships **original
vector product artwork** instead, for the credit reason in §4. The artwork is
an original asset and is consistently applied across all 35 colourway
variants; it is not photography, and the completion report says so.

### 5.4 Hosted Supabase — not used (Phase 5)

No Supabase project was reachable and Docker was not installed. The
application runs against **a real PostgreSQL 19** started locally, with the
same schema, the same roles and the same RLS policies the skill documents, so
the project points at a hosted instance by changing a connection string. This
is documented in `references/runtime-fallbacks.md`, and the schema is plain
PostgreSQL rather than Supabase-specific SQL.

### 5.5 Live payments — not integrated (Phase 3)

No provider credentials were available. The checkout runs against an
explicitly labelled **test adapter** that records a real `payments` row, a
real `payment_events` row and a real order event. The checkout UI states this,
and the acceptance report lists it under unverified.

### 5.6 Deployed site — not deployed

No hosting credentials were provided. The application is verified locally;
nothing was deployed, and no deployment is claimed.

### 5.7 Minor: one stray directory outside the workspace

A file was written once to `D:\Organized\01_Coding_Skills\...` because of a
mistyped path. It was copied to the correct location and is a harmless
duplicate. The runtime's recoverable-delete launcher refuses targets outside
the workspace and permanent deletion is blocked by policy, so it was left in
place rather than bypassing the safety mechanism. It contains one file:
`docs/media/hero-banner.svg`, 4,711 bytes.

---

## 6 · GitHub release — blocked on one authorisation

**The repository is complete and committed locally, but nothing was pushed.**

The blocker, precisely:

- `gh` is not installed, and no `GITHUB_TOKEN` / `GH_TOKEN` is present in the
  environment;
- `git config --global --list` fails — there is no `~/.gitconfig`, so there is
  no credential helper and no configured identity;
- the GitHub plugin is **installed, enabled and enabled** in the desktop app, and
  it registered an **official GitHub MCP server**
  (`https://api.githubcopilot.com/mcp/`), but that server reports
  **`authState: needs_auth`**. The Supabase and Cloudflare MCP servers in the same
  profile report `authorized`, so the mechanism works — GitHub's OAuth consent
  simply has not been granted for this profile;
- because the server is unauthorised, **no `mcp__github__*` tools are exposed to
  this session**: `tool_search` for GitHub returns zero hits, and
  `mcode-tools connector tools --keyword github` returns
  `{"tools": [], "partial": false, "provider_failures": []}`.

**One user action unblocks it:** authorise the GitHub MCP server in the desktop
app's MCP settings (the same place the Supabase and Cloudflare servers are
authorised). The tools then appear in this session and the publish can be done
from here.

Per the brief: *do not fake the push*. The local repository is prepared and
committed; publishing needs one of the following.

### The exact remaining steps

The `v1.1.0` tag **already exists locally** (created by `tools/release.mjs`), the
working tree is clean and the archive is tracked, so publishing is a pure push:

```bash
# 1. Authenticate (choose one)
gh auth login                             # GitHub CLI
# or: set GITHUB_TOKEN and use the API
# or: authorise the GitHub MCP server in the app, then ask the agent to publish

# 2. From the repository root
git remote add origin https://github.com/<you>/universal-premium-web-architect.git
git push -u origin main
git push origin v1.1.0

# 3. Attach the archive to the release
gh release create v1.1.0 \
  universal-premium-web-architect-v1.1.0.zip \
  --title "v1.1.0" \
  --notes "See CHANGELOG.md. Skill package + a complete reference storefront built with it."
```

The archive to attach is `universal-premium-web-architect-v1.1.0.zip` at the
repository root. Suggested topics, if publishing through the API:
`agent-skills`, `ai-agents`, `website-builder`, `full-stack`, `ui-ux`,
`ecommerce`, `web-development`, `automation`, `reverse-engineering`,
`supabase`, `nextjs`, `design-engineering`.

---

## 7 · The thirteen defects the build found in the skill

Every one of these was found by running the skill, not by reading it.

| # | Defect | Fix |
|---|---|---|
| 1 | Three documents used three names for the same tables | One canonical vocabulary in `database-design.md` §1.0, enforced by a validator check |
| 2 | `order_events` was written to by four documents and created by none | Created in the schema reference |
| 3 | The entity map listed tables the DDL never created, and omitted ones it did | Map and DDL reconciled |
| 4 | `SKILL.md` routed to no template at all | A routing table now names all seven templates and the step that uses each |
| 5 | The frontmatter claimed 20 *other* industries (25 total) | Corrected to 15 other industries |
| 6 | The stack hardcoded "Next.js 15" | "latest stable — verify with `npm view next version`" |
| 7 | `npx next lint` — removed in Next.js 16 | `npx eslint .`, and the validator now fails on removed APIs |
| 8 | Capability count, entity count, REFINE link and "sixteen determinations" did not match the files | All four corrected |
| 9 | Two unsupported claims (an ASVS requirement-ID format, a third-party tool count) | Removed |
| 10 | Per-archetype acceptance additions covered 4 of 20 archetypes | All twenty now covered |
| 11 | The skill had no answer for "Supabase is unreachable" | `references/runtime-fallbacks.md` added |
| 12 | The validator's `metadata` check never executed | A real YAML-subset parser replaced the regex scrape |
| 13 | The validator's coverage checks could pass on mechanically-shaped stubs | Coverage now requires distinct named entries, and failures fail |

The sixteen validator weaknesses found by audit — broad secret patterns,
dotfile scanning, `.env` rejection, anchor resolution, orphan references, file
size and binary checks, CRLF and BOM checks, unknown frontmatter keys — were
all addressed. The check count went from 56 to 65, and the new checks can fail.

---

## 8 · Reproducing this report

```bash
# the skill package
node universal-premium-web-architect/scripts/validate-skill.mjs

# the whole local release sequence in one command
node tools/release.mjs               # validate, package, verify the archive, report the tree
node tools/release.mjs --ci          # the same, and execute the CI workflow locally

# the showcase
cd showcase/footwear-store
npm ci
npm run db:start &          # a real PostgreSQL 19, no Docker
npm run db:migrate
npm run db:seed
npm run dev &

npm run typecheck            # 0 errors
npm test                     # 19 RLS tests
npm run test:e2e             # 61 checks

# the visual comparison
cd ../..
node tools/capture.mjs       # 25 matched-viewport pairs
node tools/compare.mjs       # composites + difference maps
node tools/measure-implementation.mjs

# the five scenario applications
npm --prefix showcase/scenarios install
npm --prefix showcase/scenarios run db:start
npm --prefix showcase/scenarios run db:migrate --workspaces
npm --prefix showcase/scenarios run db:seed --workspaces
npm --prefix showcase/scenarios run test --workspaces      # 80 assertions
node tools/capture-scenarios.mjs                          # 40 screenshots
```

---

## 9 · Honest summary

**What this release is.** A refined, dependency-free agent skill with a real
reference implementation behind it: a 34-table PostgreSQL database with row-level
security on every table, 8 roles, 13 permissions, server-authoritative money,
a separate admin back-office, and 80 automated checks that pass — plus **five
further applications in five other industries**, 80 more assertions, each built
from the same skill and each proving it selected the right archetype rather than
a re-skinned storefront. Every defect the skill had was found by these builds and
fixed in the skill.

**What this release is not.** It is not a demonstration of all twenty archetypes —
five of the twenty are built and tested; the other fifteen exist as blueprints and
acceptance criteria only. The reference inspection did not use REA or Craft
Anything. The product imagery is original vector artwork, not photography.
Payments and the AI model call are labelled test adapters. The sites are not
deployed, and the repository has not been pushed to GitHub.

**The most useful thing in the package** is `references/runtime-fallbacks.md`,
because it encodes the situation this build was actually in: the preferred
stack was unreachable, and the honest fallback — a real local PostgreSQL with
the same schema and the same RLS — is what turned a mock-up into a working
application.
