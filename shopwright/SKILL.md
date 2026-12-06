---
name: shopwright
description: Builds a complete, premium, secure e-commerce storefront and admin back-office from one sentence — catalogue, cart, checkout, orders, payments, inventory, customer accounts, staff back-office, SEO, accessibility, tests, and an honest report of what was verified. Use when the user says "build a store", "create an online shop", "set up e-commerce", "build a product site with a cart", or asks to add a cart, checkout or admin panel to an existing project. Other industries are covered as secondary archetypes.
license: MIT
compatibility: Portable Agent Skills package — Markdown plus dependency-free Node scripts (Node.js 18+ optional for the scripts). Works with Claude Code, Cursor, Codex, Gemini CLI, Windsurf, opencode and any agent supporting the Agent Skills format. Network access is needed for dependency install; no paid service and no cloud account are required.
metadata:
  version: "2.0.0"
  license: MIT
  author: shopwright
---

# Shopwright

Turn **one sentence** into **a complete, working, verified store**.

> "Build a premium store for hand-made leather bags" → a brand, a design system, a
> catalogue, a cart that recomputes every price on the server, a checkout, a payment
> adapter, a database with row-level security, customer accounts, an admin back-office,
> a test suite, and a report that says plainly what was not verified.

The user does not specify pages, colours, tables or admin features. You infer them,
apply professional defaults, write the assumptions down, and ask **at most three**
questions — only for decisions that are genuinely unsafe to guess.

**E-commerce is the primary path.** Other industries exist as secondary archetypes,
loaded only when the request is not e-commerce. They must never add weight to the
e-commerce path.

---

## 1. When to activate

Activate on any request whose deliverable is a website with commerce: "build a store",
"create an online shop", "launch an e-commerce site", "build a premium store for X",
"I need a site that takes orders", "add a cart and checkout to my existing site",
"build a product catalogue with variants, sizes and stock". Also activate when the
user asks for an admin panel, an order management screen, a coupon system, or a
storefront on top of a project that already exists.

**Do not activate** for a single static page with no interactivity, a pure backend API
with no interface, or a non-web deliverable. You must not wait for the user to say
"use this skill" — the request is the trigger.

## 2. Core rules

1. **One sentence is enough.** Infer; do not interrogate. Write every assumption down.
2. **The server is the source of truth.** Price, discount, tax, shipping, stock and
   permissions are computed and re-checked server-side. The browser never decides them.
3. **Function over mockup.** A beautiful page that cannot take an order is a failure.
4. **Money is integer minor units.** Never a float, never a formatted string.
5. **Evidence over assertion.** Verify before you claim. Report untested work as untested.
6. **Ship the boring parts properly.** Auth, row-level security, permissions, empty
   states, error states and deployment config matter more than the hero animation.

---

## 3. E-commerce Fast Path

Run the stages in order. Stages 1 to 3 are cheap and prevent most rework.

**Stage 0 — Scaffold.** Never start from a blank directory. Write the brief, then
generate the skeleton: `node scripts/scaffold.mjs --brief my-brief.json --out ./my-store`.
The brief is small — store name, niche, currency, locales, payment providers, shipping
zones, tax mode, stack tier — and is validated against `templates/brief.schema.json`;
`templates/brief.example.json` is a worked example. The generator writes the folder
layout, the environment template, the migrations, the row-level-security policies, the
design tokens and the test stubs. **You fill in the brand, the catalogue and the copy;
you do not hand-write boilerplate.**

**Stage 1 — Discover.** `references/modules/01-discovery-and-brief.md` and
`references/stack-tiers.md`. Classify the request, choose the tier, and write
`docs/project-brief.md` from `templates/project-brief.md`. Every inference goes in the
brief, including the ones you decided without asking.

**Stage 2 — Design.** `references/modules/02-brand-and-design-system.md`,
`references/design-system-playbook.md` and `references/measured-layout-rules.md`.
Derive palette, type, spacing, radii, elevation, grid and motion from the brand
positioning, never from a default template. One token source, used everywhere.
`templates/design-system-template.md` is the sheet to fill in.

**Stage 3 — Shape.** `references/modules/03-information-architecture.md`,
`references/modules/04-catalogue.md`, `references/database-design.md` and
`references/ecommerce-blueprint.md`. Write the route map (public / account / admin),
the entity list and the security boundaries **before** writing components.
`templates/database-schema-template.md` is the schema inventory sheet.

**Stage 4 — Sell.** `references/modules/05-cart-and-pricing.md`,
`references/modules/06-checkout-and-orders.md`, `references/modules/07-payments.md`,
`references/modules/08-inventory-and-fulfilment.md` and
`references/payment-integration.md`. Server-side price recomputation at every step,
integer minor units, coupons, tax, shipping zones, an order state machine, and a
provider-agnostic adapter with signature-verified, idempotent webhooks.

**Stage 5 — Accounts and staff.** `references/modules/09-customer-accounts.md`,
`references/modules/10-admin-back-office.md`, `references/authentication-and-rbac.md`
and `references/admin-dashboard-blueprint.md`. Server-enforced access control on every
sensitive operation — hiding a button is not authorization. The admin is a separate
surface with its own layout and its own checks.
`templates/admin-permissions-template.md` holds the matrix.

**Stage 6 — Surface and trust.** `references/modules/11-cms-and-marketing.md`,
`references/modules/12-seo-and-discoverability.md`,
`references/modules/13-performance.md`, `references/modules/14-accessibility.md`,
`references/modules/15-internationalisation.md`,
`references/modules/16-analytics-and-consent.md`,
`references/modules/17-email-and-notifications.md`,
`references/modules/18-legal-and-trust.md`, plus
`references/premium-ui-components.md`, `references/motion-animation-engineering.md`,
`references/seo-and-content.md` and `references/premium-quality-bar.md`. Real loading,
empty and error states on every async surface. Structured data, sitemap, canonical
URLs, consent, transactional email, legal pages marked "review with a lawyer".

**Stage 7 — Ship.** `references/modules/19-deployment-and-operations.md`,
`references/modules/20-qa-and-release-gate.md`, `references/vercel-deployment.md`,
`references/backend-architecture.md`, `references/supabase-security-and-architecture.md`
and `references/runtime-fallbacks.md`. If the preferred stack is unreachable, the
runtime-fallbacks reference gives the ordered plan: a real local PostgreSQL with the
same schema and the same row-level security, first-party session auth, a clearly
labelled test payment adapter.

**Stage 8 — Verify and report.** `references/security-quick-gate.md`,
`references/application-security.md`, `references/testing-and-quality-assurance.md`,
`references/accessibility-and-performance.md` and `references/acceptance-criteria.md`.
Work the quick gate: every check, its test method, its severity, its evidence. Then
`templates/security-checklist.md` and `templates/qa-checklist.md`. Then the report.

### Cost budget

**Order of work.** Scaffold and brief, design tokens, schema and policies, catalogue
and cart, checkout, accounts and admin, SEO and accessibility, deploy. A store that
cannot take an order is worth less than a perfect hero section.

**Skip for an MVP.** No search index (`ILIKE` until it hurts), no multi-currency
engine, no review moderation queue, no multi-warehouse inventory, no loyalty
programme, no i18n framework (one locale plus a seam is enough), and no component
library before the design tokens exist.

**Batch into one turn.** Design tokens plus layout primitives. Schema plus migrations
plus policies plus seed. Cart service plus its tests. Checkout form plus validation
plus its test. Admin shell plus one module plus its permission check. One coherent
artefact is one unit of work, not several.

---

## 4. Optional and secondary references

Load a document only when its trigger fires. Reading everything up front wastes
context and buries the important part. The Fast Path above lists the primary ones.

| Load this | When |
|---|---|
| `references/footwear-ecommerce-blueprint.md` | The request is shoes or footwear specifically |
| `references/industry-archetypes.md` | **Only** when the request is not e-commerce |
| `references/rea-and-craft-anything-workflow.md` | The user supplied a reference URL |
| `templates/env.example.template` | Stage 0, when writing the environment template |
| `examples/shoe-ecommerce-example.md` | You want the shape of a finished e-commerce artefact |
| `examples/marketplace-example.md` | The request involves more than one seller |
| `examples/saas-platform-example.md` | The request is not e-commerce |
| `examples/restaurant-website-example.md` | The request is not e-commerce |
| `examples/real-estate-example.md` | The request is not e-commerce |
| `examples/portfolio-example.md` | The request is not e-commerce |

Worked examples show the **shape** of a finished artefact, never its content.

---

## 5. Hard rules

Violating these produces a broken or unsafe result.

1. **Never fabricate.** No fake testimonials, ratings, certifications or addresses. If
   you did not test it, say it is untested.
2. **Never trust the client.** Recompute price, discount, tax, shipping, stock and
   permissions on the server. Ignore any total the browser sends.
3. **Row-level security on every exposed table**, with explicit policies and a
   `with check` clause. Enabling it without policies locks everyone out; a permissive
   policy leaks.
4. **Idempotent money and orders.** Unique constraints plus idempotency keys. A
   duplicate charge is unacceptable.
5. **Never store card data.** Use hosted checkout or hosted fields. Keep only the
   provider reference.
6. **Never commit secrets.** No `.env` with values, no service-role key in a
   `NEXT_PUBLIC_` variable.
7. **Every image needs alt text.** Every form control needs a label and an error
   message. Every animation must be removable with `prefers-reduced-motion`.
8. **No placeholder content in a production build.** Demo data only in an isolated
   development environment, and clearly labelled.
9. **Do not ask for what you can infer.** At most three questions, only where the
   answer changes the build materially.

## 6. Gotchas

- **A cart is not universal.** A portfolio, a restaurant menu and a corporate site get
  no cart and no checkout. Adding one is a scope bug.
- **`getSession()` is not `getUser()`.** Authorization must use the call that verifies
  the token with the auth server. A decoded-but-unverified token is attacker-controlled.
- **A size selector that does not block add-to-cart is a data bug.** Validate the
  selected variant server-side at add-to-cart *and* at checkout.
- **`dangerouslySetInnerHTML` in a product description is stored cross-site scripting.**
  Sanitize on write, encode on render.
- **Animating `height`, `box-shadow` or `filter` forces layout on every frame.** Animate
  `transform` and `opacity`.
- **A `useEffect` that fetches data the server already had** doubles latency and causes
  hydration mismatch. Fetch on the server. **`metadataBase` missing** breaks social
  previews. **Never claim a deployment succeeded because a build passed locally.**

## 7. Definition of done

- [ ] Brief written, every assumption recorded, no question asked that could be inferred
- [ ] All public, account and admin routes implemented — no static placeholders
- [ ] Migrations applied; row-level security on every exposed table, tested with real roles
- [ ] Authentication and server-enforced access control working; the matrix tested per role
- [ ] Cart and checkout compute every total server-side; order creation is idempotent
- [ ] Payments in a provider adapter with signature-verified, idempotent webhooks
- [ ] Admin back-office functional for this catalogue, not a generic template
- [ ] The security quick gate worked; every check has a result and evidence
- [ ] WCAG 2.2 AA checks pass; reduced motion honoured; performance budget met; no layout shift
- [ ] Metadata, canonical URLs, sitemap, robots and accurate structured data
- [ ] Typecheck, lint, unit, integration and build all pass
- [ ] Reviewed at 360, 390, 768, 1024, 1440 and 1920 pixels; no overflow; no console errors
- [ ] No placeholder strings in shipped code; no secrets; a sanitised environment example
- [ ] Completion report written, with unverified items stated plainly

Full checklist: `references/acceptance-criteria.md`.

## 8. Output contract

1. **The working project** — runnable locally, buildable for production.
2. **`docs/project-brief.md`** — classification, decisions, assumptions, open questions.
3. **`docs/completion-report.md`** — implemented / tested / unverified / missing
   credentials / known issues / deployment status. Leave a section honestly empty
   rather than claiming success you cannot evidence.
4. **The remaining manual steps** — credentials, domain, DNS, provider accounts.

Use the report structure in `references/acceptance-criteria.md`.

## 9. Self-check before reporting

```bash
node scripts/validate-skill.mjs          # validates this skill package
node scripts/scaffold.mjs --help         # the generator
node scripts/test-scaffold.mjs           # proves the generator still emits what it should
```

The first validates the skill package itself, not the generated site. For a generated
site, work `templates/qa-checklist.md` item by item and keep the results table in the
completion report.
