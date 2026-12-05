<div align="center">

<img src="docs/media/hero-banner.svg" alt="Universal Premium Web Architect — one prompt, a complete website" width="100%"/>

# Universal Premium Web Architect

**One prompt. A complete website.**

An agent skill that takes a single sentence — *"build a premium shoe-selling website"* —
and produces a brand, a design system, a working full-stack application with a real
database, server-enforced permissions, an admin back-office, an automated test suite, and
an honest report on what was and was not verified.

[![License: MIT](https://img.shields.io/badge/License-MIT-b45309.svg)](LICENSE)
![Package](https://img.shields.io/badge/package-39%20files-1c1917)
![Validator](https://img.shields.io/badge/validator-65%20checks%20passed-15803d)
![Showcase tests](https://img.shields.io/badge/showcase-61%2F61%20e2e-15803d)
![Database](https://img.shields.io/badge/RLS-19%2F19%20tests-15803d)
![Stack](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)
![Stack](https://img.shields.io/badge/PostgreSQL-19-4169e1?logo=postgresql&logoColor=white)

**[github.com/zihadmir2008-star/universal-premium-web-architect](https://github.com/zihadmir2008-star/universal-premium-web-architect)** ·
[Release v1.1.0](https://github.com/zihadmir2008-star/universal-premium-web-architect/releases/tag/v1.1.0) ·
[CI runs](https://github.com/zihadmir2008-star/universal-premium-web-architect/actions)

</div>

---

## What it actually is

Two things, and the second one is the proof of the first.

| | |
|---|---|
| **`universal-premium-web-architect/`** | The skill: 39 files, 21 references, 7 templates, 6 worked examples, 1 validator. Zero dependencies. |
| **`showcase/footwear-store/`** | The proof: a premium footwear storefront built *by* the skill, running against a real PostgreSQL 19 with real row-level security. |

Everything in this repository was produced by running the skill. The defects listed in
the [v1.1.0 changelog](#what-changed-in-v110) were all found by that run.

---

## The workflow

<img src="docs/media/workflow-animation.gif" alt="Animated workflow: user prompt to production ready" width="100%"/>

The skill is a **13-step workflow**, not a prompt template. Each step names the
reference document to load and the check that closes it:

```
 1  Inspect the working directory        → architecture respects what exists
 2  Classify the request                 → one of 20 industry archetypes
 3  Write the project brief              → assumptions on paper, not in your head
 4  Study the reference (if given)       → Clean Room: patterns, never assets
 5  Generate the design system           → one token source, used everywhere
 6  Define routes, data, boundaries      → the ten minutes that prevents the rewrite
 7  Implement the public site            → real loading, empty and error states
 8  Implement the backend                → service layer, zod at every boundary
 9  Implement auth, permissions, admin   → server-enforced RBAC
10  Payments and integrations            → provider-agnostic adapter, sandboxed
11  Security pass                        → OWASP ASVS 5.0.0, chapter by chapter
12  Verify, refine, report               → typecheck → lint → test → build → review
13  Deploy or prepare                    → credentials or an honest manual step
```

`SKILL.md` is 378 lines and routes every reference by trigger, so the agent loads
what it needs and nothing else.

<img src="docs/media/architecture-diagram.svg" alt="Architecture diagram: classify, design, build, gate — and the six applications that came out" width="100%"/>

The full routing map is in [`docs/architecture.md`](docs/architecture.md).

---

## The showcase

**CAIRN & CO.** — a premium footwear workshop. Original brand, original catalogue,
original copy, original vector product artwork.

<img src="docs/media/screenshots/home-desktop.png" alt="CAIRN and Co. homepage, desktop" width="100%"/>

| Route | | Route | |
|---|---|---|---|
| `/` | Homepage | `/account/orders` | Order history |
| `/shop` | Catalogue + facets | `/account/orders/[id]` | Order detail |
| `/category/[slug]` | 6 categories | `/account/addresses` | Address book |
| `/collection/[slug]` | 6 collections | `/account/profile` | Profile |
| `/product/[slug]` | Product detail | `/cart` | Bag |
| `/search?q=` | Search | `/checkout` | Checkout |
| `/quick-view` | Quick view | `/order/[id]/confirmation` | Confirmation |
| `/wishlist` | Wishlist | `/login` `/register` `/forgot-password` | Auth |
| `/admin` | Dashboard | `/admin/products` `/admin/inventory` | Catalogue |
| `/admin/orders` `/admin/orders/[id]` | Fulfilment | `/admin/customers` `/admin/coupons` | Commerce |
| `/admin/content` `/admin/reviews` | Content | `/admin/newsletter` `/admin/staff` `/admin/audit` | Admin |

<details>
<summary>More screenshots</summary>

| | | |
|---|---|---|
| <img src="docs/media/screenshots/shop-desktop.png" alt="Shop page" width="100%"/> | <img src="docs/media/screenshots/product-desktop.png" alt="Product detail" width="100%"/> | <img src="docs/media/screenshots/admin-dashboard.png" alt="Admin dashboard" width="100%"/> |
| <img src="docs/media/screenshots/mobile-home.png" alt="Mobile homepage" width="100%"/> | <img src="docs/media/screenshots/mobile-product.png" alt="Mobile product" width="100%"/> | <img src="docs/media/screenshots/admin-inventory.png" alt="Admin inventory" width="100%"/> |

</details>

### What is real about it

- **34 tables**, applied by migration, with foreign keys, check constraints and
  indexes. Money is stored in integer minor units, never floats.
- **Row-level security on every table**, enforced by PostgreSQL. The application
  connects as `app_runtime` — a `NOINHERIT`, `NOBYPASSRLS` role that holds no
  privileges of its own. Each request assumes a scoped role (`app_customer`,
  `app_staff_admin`, …) inside a transaction, so the database refuses anything the
  caller is not entitled to.
- **8 roles and 13 permissions**, one matrix, enforced twice: once by
  `requireStaff(permission)` and again by the RLS policy.
- **Sessions** are random 32-byte tokens in an httpOnly cookie; only the SHA-256
  hash is stored. Passwords use scrypt from the Node standard library.
- **Money is recomputed on the server** at add-to-cart, at cart render and again
  at checkout. The browser never sends a total.
- **Stock is decremented conditionally**, so two concurrent checkouts cannot drive
  stock negative.
- **Original product artwork**: 35 vector illustrations generated from a parametric
  generator in `tools/generate-product-art.mjs`.

---

## Five more industries, one skill

A skill that only works for shops is a shop template. To prove the routing is real,
the same package was used to build **five further applications** — each one a
separate Next.js app with its own database, migrations, row-level-security
policies, design system and test suite.

| Application | Prompt | Archetype | What proves it is *this* industry |
|---|---|---|---|
| **Cassini** | "Build a premium AI SaaS platform." | AI apps + SaaS | No cart, no SKU. Plans and subscriptions only. The quota is checked before the model is called. |
| **Ember & Ash** | "Build a premium restaurant website." | Restaurant + booking | No cart, no checkout. Capacity is time-bound: two guests cannot book the last table. |
| **Commonwork** | "Build a modern multi-vendor marketplace." | Marketplaces | One order spans several makers; the commission is snapshotted per line; the maker's balance is derived from a ledger. |
| **Northquay** | "Build a premium real estate platform." | Real estate | No basket, no payment. A viewing request becomes a lead that belongs to one agent. |
| **Alden Rowe** | "Build a premium creative portfolio website." | Portfolios | No cart, no price, no SKU. A case study and an enquiry form. |

| | | |
|---|---|---|
| <img src="docs/media/screenshots/scenario-ai-saas-desktop.png" alt="Cassini, the AI SaaS platform" width="100%"/> | <img src="docs/media/screenshots/scenario-restaurant-desktop.png" alt="Ember and Ash, the restaurant site" width="100%"/> | <img src="docs/media/screenshots/scenario-marketplace-desktop.png" alt="Commonwork, the marketplace" width="100%"/> |
| <img src="docs/media/screenshots/scenario-real-estate-desktop.png" alt="Northquay, the property search" width="100%"/> | <img src="docs/media/screenshots/scenario-portfolio-desktop.png" alt="Alden Rowe, the design portfolio" width="100%"/> | <img src="docs/media/screenshots/scenario-portfolio-mobile.png" alt="Alden Rowe on mobile" width="100%"/> |

**80 assertions across the five applications, 20/20 gates green.** The anti-template
check is mechanical: each test suite fails if the database contains a table that
belongs to a *different* archetype, so a generic storefront cannot pass a portfolio's
suite.

The full evidence — blueprint selection per scenario, the references consulted, the
defects found and fixed, and the honest limitations — is in
[`validation/scenario-results/scenario-report.md`](validation/scenario-results/scenario-report.md).

The five applications live in [`showcase/scenarios/`](showcase/scenarios/) and share
two small packages (`db-core` for the transaction-and-RLS access layer, `app-core`
for sessions, HTTP helpers and money), which is what kept a five-application run
affordable.

Each application also carries the skill's own Step 3 artefact — a project brief
recording its classification, design direction and decisions — at
`showcase/scenarios/apps/<app>/docs/project-brief.md`.

---

## The numbers

Every figure below was produced by a command in this repository. None are
estimates.

### Skill package validator

```
$ node scripts/validate-skill.mjs
65 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

The v1.0.0 validator reported **56** checks. v1.1.0 reports **65**, and the
extra ones can actually fail — the old ones mostly could not.

| Check | What it now proves |
|---|---|
| `skill:frontmatter` | The frontmatter parses as YAML, not as a regex scrape |
| `skill:metadata` | The `metadata` map is real and flat — this check **never executed** in v1.0.0 |
| `skill:frontmatter-keys` | Unknown top-level keys are rejected |
| `refs:integrity` | 401 internal references and every `#anchor` resolve |
| `refs:orphans` | Every reference, template and example is routed from `SKILL.md` |
| `secret:scan` | 20 credential shapes across 39 files, including dotfiles |
| `secret:env` | A `.env` file in the package is a failure, not a shrug |
| `placeholder:scan` | Every text file, not just `.md` |
| `coverage:*` | Distinct, *named* entries — stubs no longer pass |
| `schema:vocabulary:*` | One table vocabulary across the package |
| `api:obsolete` | Removed framework APIs are caught |

### Route inventory

```
$ node tools/count-routes.mjs
page.tsx                    44
route.ts (handlers)         2
total route entries         46

storefront pages            30  (of which 5 under /account)
admin pages                 14
admin navigation modules    11
api handlers                1
```

The showcase has **30 storefront pages** — home, three catalogue pages, product, cart,
checkout, search, wishlist, five account pages, three auth pages, twelve content
pages and the order confirmation — plus a **14-page admin** whose navigation exposes
**11 modules**, plus two route handlers (`/api/coupon` and the newsletter form).
That is 46 route entries in total.

### Database and security

```
$ npx vitest run tests/rls.test.ts
 Test Files  1 passed (1)
      Tests  19 passed (19)
```

Including the assertions that matter:

- an anonymous visitor reads **0** orders;
- customer A sees **only** their own orders, and customer B sees only theirs;
- customer A **cannot** insert an address owned by customer B;
- customer A **cannot** delete customer B's address;
- support staff **cannot** write products;
- product managers **cannot** write orders, and cannot read them;
- order managers **cannot** update inventory;
- product managers **can** update inventory.

### End-to-end

```
$ npx tsx tests/e2e/smoke.mjs
61/61 checks passed
```

28 public routes return 200 · the admin refuses signed-out and non-staff callers ·
a product manager is refused the order surface and staff management · a customer
sees only their own orders · a pair can be added to the bag and taken through
checkout to a confirmation with an order number · zero console errors.

### Multi-industry scenario suite

```
$ npm --prefix showcase/scenarios run test --workspaces
portfolio      15 passed (15)
ai-saas        12 passed (12)
restaurant     23 passed (23)
real-estate    19 passed (19)
marketplace    11 passed (11)
```

80 assertions across five separate applications. Every one of them also passes
`tsc --noEmit`, `eslint` and `next build` — 20/20 gates. The assertions that matter
most are the negative ones: each suite fails if the database contains a table that
belongs to a different archetype, and each suite proves the isolation the archetype
demands — a restaurant's last table cannot be double-booked, a marketplace's maker
cannot read another maker's ledger, a real-estate agent cannot read another agent's
leads, and a past-due SaaS workspace loses its paid entitlements.

### Visual comparison against the reference

25 matched-viewport pairs captured with Playwright at 1440×900, 1920×1080,
768×1024, 390×844 and 360×800, with side-by-side composites and pixel-difference
images in [`validation/visual-comparisons/`](validation/visual-comparisons/).

#### Reference beside implementation

Three of the composites, reference above and the original-branded implementation
below, at the same viewport and the same moment.

| Shop / listing — the closest match, 6.89 % different |
|---|
| <img src="docs/media/comparisons/shop-desktop-1440x900-comparison.png" alt="NutroBite shop page above, the CAIRN and CO. shop page below" width="100%"/> |

| Product detail — 12.40 % different |
|---|
| <img src="docs/media/comparisons/product-desktop-1440x900-comparison.png" alt="NutroBite product page above, the CAIRN and CO. product page below" width="100%"/> |

| Homepage — 37.13 % different |
|---|
| <img src="docs/media/comparisons/home-desktop-1440x900-comparison.png" alt="NutroBite homepage above, the CAIRN and CO. homepage below" width="100%"/> |

The pixel-difference maps for the same three pairs:

| Shop | Product | Home |
|---|---|---|
| <img src="docs/media/comparisons/shop-desktop-1440x900-difference.png" alt="Pixel difference map, shop page" width="100%"/> | <img src="docs/media/comparisons/product-desktop-1440x900-difference.png" alt="Pixel difference map, product page" width="100%"/> | <img src="docs/media/comparisons/home-desktop-1440x900-difference.png" alt="Pixel difference map, homepage" width="100%"/> |

**What the comparison shows.** The structural match is close: the same
filter-sidebar-plus-four-column-grid composition, the same circular discount
badge, the same result-count-and-sort row, the same flat card treatment. The
difference that remains is content and imagery — a Bengali grocery storefront
against an English footwear brand, with the reference's product photography
against original vector artwork.

**Attribution.** The reference screenshots are of [nutrobite.com](https://nutrobite.com)
and belong to NutroBite. They are included here only to document the comparison
audit, and no ownership of NutroBite's assets, brand or content is claimed. The
implementation is an original adaptation of publicly observable design patterns,
with its own brand, copy, catalogue and artwork.

| Page | Pixel difference (5 viewports) | Rubric |
|---|---|---:|
| Shop / listing | **4.71 % – 13.22 %** | **89** / 100 |
| Product detail | **8.07 % – 24.21 %** | **89** / 100 |
| Account | **10.65 % – 38.17 %** | **79** / 100 |
| Home | **23.52 % – 46.01 %** | **82** / 100 |
| Cart | **44.54 % – 52.80 %** | **78** / 100 |
| | | **mean 83** / 100 |

The comparison was run **twice**. The second run followed a correction to the
layout geometry, and the result is worth reading carefully: after the fix every
measured geometric property matches the reference exactly — container 1190 px,
filter sidebar 268 px, card image 201 × 201 px, column pitch 221 px, product
gallery 565 × 565 px — and the mean moved from 82 to 83 while the pixel
difference moved by less than a tenth of a point. **The remaining gap is not
geometry.** It is imagery (original vector artwork, because the image generator
returns HTTP 402) and content that a premium storefront carries and a grocery
site does not.

Read the scores honestly: the low pixel numbers are where the structure
genuinely matches. The high numbers are where the content is *supposed* to
differ — a Bengali grocery hero against an English brand homepage, and an empty
cart against a cart with three lines in it. The brief's ≥ 90 target is **not
met on any page**; the two closest are at 89. See
[`validation/visual-comparisons/comparison-report.md`](validation/visual-comparisons/comparison-report.md)
for the per-page rubric, what was fixed, and what was deliberately left different.

---

## How the skill is organised

```
universal-premium-web-architect/
├── SKILL.md                    # 378 lines — the 13-step workflow + routing
├── references/                 # 21 documents, loaded only when triggered
│   ├── industry-archetypes.md  # 20 archetypes and the routing table
│   ├── design-system-playbook.md
│   ├── ecommerce-blueprint.md  # 28-page storefront inventory
│   ├── footwear-ecommerce-blueprint.md
│   ├── admin-dashboard-blueprint.md
│   ├── database-design.md      # canonical schema + vocabulary
│   ├── authentication-and-rbac.md
│   ├── application-security.md # OWASP ASVS 5.0.0, 17 chapters
│   ├── runtime-fallbacks.md    # NEW in v1.1.0
│   └── … 11 more
├── templates/                  # 7 fill-in-the-blank artefacts
├── examples/                   # 6 worked examples, six different industries
└── scripts/validate-skill.mjs  # dependency-free validator
```

### Progressive disclosure

The routing table in `SKILL.md` says exactly when each document is read. A
footwear build loads the footwear blueprint, the design system playbook, the
admin blueprint, the security references and the QA checklist — and nothing else.
Twenty industry archetypes are documented; a build loads one.

---

## Install

The package is a folder of Markdown and one Node script.

**As an Agent Skill** — copy the folder into your agent's skills directory:

| Client | Location |
|---|---|
| Claude Code | `~/.claude/skills/` |
| Cursor | `~/.cursor/skills/` |
| Codex | `~/.codex/skills/` |
| Windsurf / opencode / Gemini CLI | their equivalent `skills/` folder |

Then verify it:

```bash
cd universal-premium-web-architect
node scripts/validate-skill.mjs
```

**As a reference** — the `references/` folder is plain Markdown and reads on its own.

### Running the showcase

```bash
cd showcase/footwear-store
npm ci

# npm 11 blocks dependency install scripts, and the embedded PostgreSQL needs
# the one it ships. On Linux and macOS it creates the shared-library symlinks
# that initdb and postgres load; on Windows it is a no-op, so the breakage
# only ever shows up on a non-Windows machine.
node ../../tools/run-postinstalls.mjs .

# a real PostgreSQL, started locally — no Docker, no cloud account
npm run db:start        # in one terminal
npm run db:migrate      # in another
npm run db:seed
npm run dev              # http://localhost:3000
```

Seeded development accounts (local only):

| Account | Password | Role |
|---|---|---|
| `owner@cairn.test` | `DevOwner!2026` | Owner — every permission |
| `manager@cairn.test` | `DevManager!2026` | Product Manager — no orders, no staff |
| `shopper@cairn.test` | `DevShopper!2026` | Customer |

---

## Design decisions worth knowing about

**One schema vocabulary.** v1.0.0 used three different names for the same
tables across three documents (`variants` / `product_variants`,
`inventory_levels` / `inventory`, `stock_movements` / `inventory_movements`).
An agent following all three could not satisfy them at once. v1.1.0 states one
vocabulary in `references/database-design.md` §1.0 and the validator enforces it.

**No hardcoded framework versions.** v1.0.0 said "Next.js 15". Next.js 16
removed `next lint`. The skill now says *latest stable — verify with
`npm view next version`* and the validator fails if a removed API reappears.

**A fallback for when the preferred stack is missing.** The build behind this
release ran with no Supabase project, no Docker and no payment credentials.
`references/runtime-fallbacks.md` is the ordered plan: a real local PostgreSQL
with the same schema and the same RLS, first-party session auth, and a clearly
labelled test payment adapter. It also says plainly what you may **not** claim
without evidence.

**Admin is a separate application.** `/admin` has its own layout, its own
navigation and its own density. It does not inherit the storefront chrome, and it
does not appear in the storefront's sitemap.

---

## Repository layout

```
universal-premium-web-architect/   the skill package (publishable on its own)
showcase/
├── footwear-store/                  the reference implementation (the shoe storefront)
└── scenarios/                      five more industries, one npm workspace
    ├── apps/{portfolio,ai-saas,restaurant,real-estate,marketplace}/
    └── packages/{db-core,app-core}/   the shared access layer and session helpers
validation/
├── reference-audit/               NutroBite audit + measured design spec
├── visual-comparisons/            matched-viewport captures + diffs
├── scenario-results/              per-industry runs
└── final-acceptance-report.md     the honest report
docs/
├── architecture.md                 how SKILL.md routes to references
├── how-it-works.md                the 13 steps in detail
├── installation.md
├── compatibility.md
├── examples.md
└── media/                         logo, hero, diagram, animation, screenshots
tools/                             capture, comparison, art and GIF generators
                                   plus the release, CI, scenario and publish runners
.github/workflows/validate-skill.yml
```

### The CI workflow actually runs

The brief asks that the CI workflow be verified before its badge is presented as
passing. `tools/verify-ci.mjs` reads `.github/workflows/validate-skill.yml`,
extracts every `run:` block and executes it with bash exactly as the runner
would — one source of truth, no copy of the workflow to drift.

```
$ node tools/verify-ci.mjs
=== job: validate ===
PASS  Validate the skill package
PASS  Check the package layout
PASS  Check for committed secrets
PASS  Check the repository is safe to publish
PASS  Check for committed machine paths
=== job: showcase ===
PASS  Install showcase dependencies
PASS  Restore blocked install scripts
PASS  Typecheck
PASS  Unit and integration tests (RLS)
=== job: scenarios ===
PASS  Install scenario dependencies
PASS  Restore blocked install scripts
PASS  Build, start and exercise the five scenario applications
=== job: release ===
PASS  Validate the extracted release archive

12 passed, 0 failed, 8 skipped (host actions)
```

The `uses:` steps are host actions and are reported as **skipped**, not as passed.

**It has now run on GitHub too.** The repository is published, and the push triggered the real
workflow on `ubuntu-latest` — twice, both green:

```
Run #1  7c807b8  Success — all four jobs  1m 39s
Run #2  65538a2  Success — all four jobs  1m 21s
         Validator (dependency-free)          9s
         Showcase (typecheck and tests)      38s   Vitest: 1 file passed, 19 tests passed
         Scenario applications (route level) 1m 18s
         Release package integrity           10s
```

Those runs are what confirmed the platform-dependent install-script fix on Linux, and what
exposed a real defect in the workflow itself: `actions/checkout@v4` and `actions/setup-node@v4`
target a deprecated Node 20, so a stale major keeps a build green while printing a warning nobody
reads. Both are now at `@v7` on Node 24.

**Running it found three real defects** that would have failed on a runner:

- The release archive had been built with PowerShell's `Compress-Archive`, which
  writes entry names with backslashes. On a Linux runner `unzip` flattens those
  into single files whose names contain a backslash, so the release job's
  `find /tmp/pkg -name validate-skill.mjs` would have matched nothing and **CI
  would have failed**. `tools/package-skill.mjs` rebuilds the archive with
  forward-slash entries and a fixed timestamp, so the archive is now portable
  **and reproducible** — two runs over the same tree produce a byte-identical
  file.
- npm 11 blocks dependency `postinstall` scripts by default, so a fresh
  `npm ci` left esbuild without its native binary and the embedded PostgreSQL
  without its hydrated links. The symptom pointed somewhere unhelpful:
  `npm run db:migrate` failed with `command failed … tsx src/db/migrate.ts`,
  which reads like a broken migration. `npm rebuild` does **not** lift the
  block, so `tools/run-postinstalls.mjs` runs exactly those two scripts and
  then verifies the artifacts.
- The workflow waited for PostgreSQL with a **TCP connect**, which is not a
  readiness check: PostgreSQL binds its port and *then* starts up, so the
  connect succeeded while the first real query failed with `the database system
  is starting up`. `tools/wait-for-postgres.mjs` asks the server a question and
  waits for the answer.

The workflow also stopped depending on `nc`, which is not present on every runner
image.

### One command for the whole release

```
$ node tools/release.mjs
PASS  Validate the skill package          65 passed, 0 warning(s), 0 failure(s)
PASS  Package the release archive         39 files -> 388,490 bytes
PASS  Validate the extracted archive      39 files extracted; 65 passed, 0 warning(s), 0 failure(s)
PASS  Repository state                    46 commits, 542 tracked files, clean tree
PASS  Tag the release                      v1.1.0 tagged at HEAD

Everything local is verified. Publishing still needs an authenticated GitHub.
```

Add `--ci` to execute the workflow locally as well. The script never pushes
anything: publishing is a separate, explicit step.

### The release stands on its own

Every other check runs against the working tree, where an uncommitted file could
quietly satisfy a dependency. `tools/verify-clean-clone.mjs` clones the
repository, installs and type-checks it, and proves the tracked tree is
self-sufficient:

```
$ node tools/verify-clean-clone.mjs
PASS  git clone
      542 tracked files in the clone
PASS  validate the skill package from the clone
PASS  npm ci in showcase/footwear-store
PASS  restore the blocked install scripts
PASS  typecheck the showcase from the clone
PASS  npm ci in showcase/scenarios
PASS  restore the blocked install scripts (scenarios)
PASS  typecheck the five scenario applications

the clone stands on its own: 542 tracked files, no untracked dependency.
```

---

## Industry coverage

Ecommerce · Fashion & apparel · Shoes & footwear · Food & beverage · Restaurant &
hospitality · SaaS platforms · AI web applications · Marketplaces · Portfolios ·
Creative agencies · Corporate websites · Education & LMS · Online booking · Real
estate · Healthcare & wellness · Financial dashboards · Communities · Blogs &
media · Events · Service businesses.

Each archetype carries its own acceptance additions — what must exist, what must
**not** exist, and the extra gates. A portfolio gets no checkout. A marketplace
gets seller onboarding and per-seller order scoping.

Five of those archetypes are not just described here — they are **built and tested**
in [`showcase/scenarios/`](showcase/scenarios/): portfolio, AI SaaS, restaurant,
marketplace and real estate. The remaining fifteen are covered by the archetype
blueprints and the worked examples in the skill package, and have **not** been
built as runnable applications.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The short version: every change to the
skill must be justified by something that actually went wrong, and the package
must keep zero dependencies.

## Security

See [SECURITY.md](SECURITY.md). Please do not report vulnerabilities in a public
issue.

## License

MIT — see [LICENSE](LICENSE).

---

<div align="center">
  <sub>CAIRN &amp; CO. is a demonstration project. NutroBite is an independent
  site used as a visual reference under clean-room conditions; no NutroBite
  asset, copy or code is included here.</sub>
</div>
