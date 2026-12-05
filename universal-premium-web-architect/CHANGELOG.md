# Changelog

## [1.1.0] — 2026-12-05

Validated against two production builds: the premium footwear storefront (46 route entries,
a 34-table schema, working RLS, a role-based admin and a 61-check end-to-end suite)
**and** a five-application multi-industry acceptance run (AI SaaS, restaurant,
marketplace, real estate and portfolio — 80 database-backed assertions across five
separate Next.js applications, plus 52 route-level HTTP checks that drive each
application as the database role it actually runs as, 20/20 gates green). Every change
below was made because a build found a real problem.

### Fixed

- **The creation order for RLS helpers was never stated.** PostgreSQL validates a
  `LANGUAGE sql` function body when the function is created, so a helper that reads
  a table cannot exist before that table, and a policy that calls a helper cannot
  exist before that helper. The order is now tables → helper functions → policies
  → grants, with the two misleading error messages spelled out.
- **`INSERT … RETURNING` needs the SELECT policies too.** A public role that may
  insert a contact form but may not read the inbox was refused the new row's id
  with `new row violates row-level security policy`. The fix — granting a blanket
  `SELECT` — would have reopened the leak the policy prevented. The working
  pattern is a single-use token carried on the row and published as the session
  key, and it is now documented with the SQL.
- **The privilege error and the policy error were indistinguishable.** A missing
  `SELECT` privilege and a missing `SELECT` policy produced two different
  failures, one of which points at the wrong layer. The distinction is now
  tabulated.
- **A buyer could have been given `UPDATE` on inventory.** Reserving stock at
  checkout is a platform operation; the write now belongs in a `SECURITY DEFINER`
  function that takes the row lock and returns a sentinel, and the pattern is
  documented.
- **Postgres roles are cluster-wide, so two applications can silently share one
  role's policies.** The namespacing rule is now in the schema reference.
- **`turbopack.root` had to be the workspace root.** With hoisted dependencies and
  an app in `apps/<name>/`, React and the shared packages resolved as "not found"
  even though they were installed. Documented, with the release-build check that
  catches it.
- **A `postcss.config.mjs` that registers the Tailwind loader a second time
  crashes the CSS pipeline** with an "exit code: 0" that means the child process
  succeeded and the pipe closed early. Documented.
- **PostgreSQL refuses a migration file that starts with a UTF-8 BOM**, which is
  exactly what PowerShell's `Set-Content -Encoding UTF8` writes. The error names
  an encoding, not a BOM. Documented, with the one-line fix.
- **A missing table privilege only fails at the request.** A service-layer suite runs as
  the database owner, so it cannot see that the runtime role has no `SELECT` on the
  table holding its own session row. Every authenticated page returned 500 while 80
  database-level assertions stayed green. The rule and the route-level test that
  catches it are now in the schema and testing references.
- **A role that may not read a table needs a narrow read function.** A seller must see
  its own order lines, but an order row carries the buyer's identity and the
  cross-maker total, so granting `SELECT` on orders would leak both. The narrow
  `SECURITY DEFINER` function is now documented.
- **A PostgreSQL `date` arrives in Node as a JavaScript `Date`,** which React cannot
  render. The page failed with `Objects are not valid as a React child` and the error
  never mentioned the database. The query now casts at the boundary.
- **The embedded-postgres install script is platform-dependent, which hides the
  problem from Windows developers.** Its symlink manifest lists 14 shared
  library sonames on Linux x64 and none on Windows, so the script is a no-op
  on Windows and the same instructions fail elsewhere with a confusing
  missing-library error. The reference now says so explicitly.
- **The CI examples pinned `actions/checkout@v4` and `actions/setup-node@v4`** —
  three majors behind — and a Node 20 runtime that GitHub has deprecated. The
  examples now use `@v7` on Node 24, and the reference says to check the current
  major before copying it. A stale major keeps the build green while printing a
  deprecation warning on every run, which nobody reads.
- **The canonical table vocabulary.** `references/database-design.md`,
  `references/ecommerce-blueprint.md` and `references/admin-dashboard-blueprint.md`
  used three different names for the same tables (`variants` / `product_variants`,
  `inventory_levels` / `inventory`, `stock_movements` / `inventory_movements`).
  An agent following all three could not satisfy them at once. One vocabulary
  now wins, and it is stated in a table at the top of the schema reference.
- **`order_events` had no CREATE TABLE.** Four documents wrote to it and one
  document created it. It is now created in the schema reference.
- **The entity map listed tables the DDL never created** (`variant_attributes`,
  `cms_sections`, `blog_posts`) and omitted tables it did create
  (`payment_events`, `reviews`). The map now matches the DDL.
- **SKILL.md did not route to any template.** Steps 6, 8 and 9 had no pointer to
  the schema, permissions or environment templates. A routing table now names
  every template and the step that uses it.
- **The frontmatter overstated the archetype count** — "20 other industries"
  implied 25; there are 20 in total.
- **The stack named a specific Next.js version.** It now says "latest stable —
  verify with `npm view next version`", because `next lint` was removed in
  Next.js 16 and a pinned version goes stale.
- **`npx next lint` in the QA checklist** — removed in Next.js 16. Now
  `npx eslint .`.
- **Count claims that did not match the files** — the capability table, the
  entity count, the REFINE-loop link and the "sixteen determinations" list.
- **Two unsupported claims** about the ASVS requirement-ID format and a
  third-party tool count were removed.

### Added

- **`examples/real-estate-example.md`** and **`examples/portfolio-example.md`** —
  the package had no worked example for two of the twenty archetypes, and the
  worked examples are the fastest way to understand a blueprint's shape. Both are
  now written, with the classification, the design direction, the route map, the
  entities, the backend decisions, the journeys to test and the acceptance
  criteria.
- **The multi-industry acceptance run.** Five separate Next.js applications —
  portfolio, AI SaaS, restaurant, real estate and marketplace — each with its own
  database, migrations, RLS policies, design system and test suite. The five
  applications assert that each other archetype's commerce model is *absent*, so a
  generic storefront cannot pass. 80 assertions, 20/20 gates.
- **`references/database-design.md` §9** — the runtime rules above, written down
  rather than left to be rediscovered.
- **`references/backend-architecture.md` §16** — monorepos, shared packages and
  the module-resolution traps.
- **`references/backend-architecture.md` §4.5** — serialising dates and other
  driver-native types at the query, so a `Date` never reaches a component.
- **`references/testing-and-quality-assurance.md` §2.3** — testing a route as the
  database role it actually runs as, which is the only level at which a missing
  grant is visible.
- **`references/runtime-fallbacks.md` §7** — the Windows and encoding traps, plus
  the npm install-script behaviour that silently breaks a fallback stack, and the
  fact that `npm rebuild` does not lift npm 11's block.
- **`references/runtime-fallbacks.md`** — the ordered fallback plan for when
  Supabase, Docker or provider credentials are unavailable: a real local
  PostgreSQL with the same schema and the same RLS, first-party session auth,
  and a labelled test payment adapter. Written after a full build ran in an
  environment with none of the preferred services.
- **Per-archetype acceptance additions for all 20 archetypes.** Previously only
  four archetypes had them.

### Changed

- The validator now fails on things it previously only warned about, and
  checks anchors, dotfiles, orphan references, file size and frontmatter
  validity. See the CHANGELOG entry for v1.0.0 below for the original scope.

All notable changes to this skill package are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-11-30

Initial release.

### Added

**Core skill**

- `SKILL.md` — activation triggers, the 13-step execution workflow, progressive
  disclosure routing table, hard rules, gotchas, definition of done, output contract.

**References (20)**

- `references/industry-archetypes.md` — the classification methodology (16
  determinations from a one-sentence request) plus 20 industry blueprints covering
  design direction, pages, interactions, backend, data, admin, permissions, security
  and testing.
- `references/ecommerce-blueprint.md` — the general commerce blueprint: 28-page
  inventory, variant model, catalog mechanics, cart/checkout with server-authoritative
  pricing, coupons, reviews, wishlist, customer account, and an industry
  parameterization table (shoes, clothing, electronics, cosmetics, food, furniture,
  accessories, grocery, sports, digital).
- `references/footwear-ecommerce-blueprint.md` — shoe-specific model: size runs and
  conversion, size charts, size-specific stock, colorways, gender collections, shoe
  types, mandatory size selection, fit guidance, footwear returns and test focus.
- `references/admin-dashboard-blueprint.md` — admin IA, 12 ecommerce admin modules,
  order status state machine, audit-log schema, reusable data-table and KPI patterns,
  and equivalent admin modules for non-commerce industries.
- `references/design-system-playbook.md` — brand derivation, OKLCH palette method with
  contrast math, typography and fluid type, spacing/radii/elevation/grid scales, a
  complete Tailwind v4 `@theme` block, dark mode, and an anti-generic checklist.
- `references/premium-ui-components.md` — 33 component specifications with responsive
  behavior, interaction states, accessibility requirements and code sketches.
- `references/motion-animation-engineering.md` — animation decision rules, duration
  and easing tokens, scroll reveals, stagger, counters, App Router page transitions,
  cart drawer, reduced-motion implementation, and performance discipline.
- `references/backend-architecture.md` — application separation, folder structure,
  request lifecycle, service layer, validation, error handling, logging, transactions,
  idempotency, API conventions, rate limiting, caching, background jobs, third-party
  adapters, file storage and environment validation.
- `references/database-design.md` — schema design method, the 32-entity commerce
  model with PostgreSQL DDL, modelling patterns, money handling, inventory ledger,
  indexing rules, constraints, migrations, transactions, retention and recovery.
- `references/authentication-and-rbac.md` — Supabase Auth flows, session handling,
  the role/permission model, server-side enforcement guards, staff lifecycle, admin
  MFA, brute-force protection and an authorization test matrix.
- `references/application-security.md` — OWASP ASVS 5.0.0 chapter mapping and
  implementable controls for encoding, validation, injection, XSS, CSRF, SSRF, IDOR,
  uploads, headers/CSP, rate limiting, secrets, data protection, logging and security
  testing, with honest claims guidance.
- `references/supabase-security-and-architecture.md` — RLS fundamentals and policy
  anatomy, policy SQL, storage buckets and signed URLs, `auth.users` vs `profiles`,
  service-role handling, pooling, migration workflows and RLS test harnesses.
- `references/payment-integration.md` — provider-agnostic adapter design, provider
  selection, payment state machine, webhook verification and replay protection,
  idempotency, server-side amount validation, refunds, PCI obligations and test plans.
- `references/seo-and-content.md` — metadata strategy, canonical/sitemap/robots,
  JSON-LD for Product, Breadcrumb, Organization, LocalBusiness, FAQ and Article,
  semantic SEO, content honesty rules and multilingual handling.
- `references/accessibility-and-performance.md` — WCAG 2.2 AA requirements with code,
  a11y testing, Core Web Vitals budgets, image/font/bundle optimization, CLS
  prevention and budget enforcement in CI.
- `references/testing-and-quality-assurance.md` — the
  STUDY → PLAN → BUILD → CHECK → REFINE → READY loop, test strategy for this stack,
  Vitest/Playwright/axe examples, the 6-viewport review matrix, console and network
  hygiene, and the honest completion report.
- `references/vercel-deployment.md` — environment separation, Vercel configuration,
  migrations before release, CI pipeline, deployment verification, rollback and
  never-fabricate rules.
- `references/rea-and-craft-anything-workflow.md` — evidence-first reference
  inspection using REA and Craft Anything, Clean Room vs Deep modes, the capture log
  format, confidence and coverage reporting, and IP-safe recreation.
- `references/nutrobite-reference-audit.md` — a worked reference audit of
  nutrobite.com: observed elements, interaction behavior, page structure, reusable
  patterns, responsive observations, strengths, improvements, and the features that
  need new implementation.
- `references/acceptance-criteria.md` — the verifiable definition of done, per-archetype
  additions, and the completion report template.

**Templates (7)**

- `templates/project-brief.md`
- `templates/design-system-template.md`
- `templates/database-schema-template.md`
- `templates/admin-permissions-template.md`
- `templates/security-checklist.md`
- `templates/qa-checklist.md`
- `templates/env.example.template`

**Examples (4)**

- `examples/shoe-ecommerce-example.md`
- `examples/saas-platform-example.md`
- `examples/restaurant-website-example.md`
- `examples/marketplace-example.md`

**Tooling**

- `scripts/validate-skill.mjs` — dependency-free package validator. Checks the
  Agent Skills frontmatter contract, required files, empty documents, placeholder
  markers, internal reference integrity, content coverage and committed credentials.

**Project**

- `README.md` — overview, installation, usage, compatibility and limitations.
- `LICENSE` — MIT.
- `CHANGELOG.md` — this file.

### Researched

Sources consulted while building this package (verified 2026-11-30):

- REA — <https://github.com/morluto/rea> (MIT) — MCP + CLI, evidence-first
  investigation model, guided MCP prompts.
- Craft Anything — <https://github.com/storytold/craft-anything> (MIT OR Apache-2.0)
  — Study → Build → Check → Ready, Clean Room / Deep modes.
- Agent Skills specification — <https://agentskills.io/specification> — frontmatter
  contract, directory conventions, progressive disclosure budgets.
- OWASP ASVS 5.0.0 (published 30 May 2025) —
  <https://owasp.org/www-project-application-security-verification-standard/> —
  17 verification chapters, mapped to the OWASP ASVS 5.0.0 chapter list.
- nutrobite.com — inspected publicly as a Clean Room reference.

### Known limitations

- REA and Craft Anything are **not** installed in the build environment, so neither
  was exercised end-to-end here. Their documented workflows are integrated by
  reference and degrade gracefully to browser-based inspection.
- Payment provider field names are intentionally **not** hardcoded; the skill
  instructs the agent to verify each provider's current API in official
  documentation before implementing an adapter.
- Dependency versions are intentionally **not** pinned in the documentation; the
  skill instructs the agent to install and pin the latest stable release and to
  verify current APIs.
