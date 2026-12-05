---
name: universal-premium-web-architect
description: Designs, builds and ships complete production websites from a one-sentence brief — ecommerce storefronts, SaaS platforms, restaurants, marketplaces, portfolios and 15 other industries. Use when the user says "build a website", "create an online shop", "make a web app", "build a business site", "recreate this website with my own brand", or gives any short request for a new web product. Covers industry classification, brand and design-system generation, full-stack Next.js + Supabase implementation, admin dashboards, payments, RBAC, OWASP ASVS security hardening, accessibility, SEO, automated testing and deployment.
license: MIT
compatibility: Portable Agent Skills package. Works with any agent supporting the Agent Skills format (Claude Code, Cursor, VS Code Copilot, Codex, Gemini CLI, Windsurf, opencode and others). Node.js 18+ optional for scripts/validate-skill.mjs. Network access needed for research and dependency install. REA and Craft Anything CLIs are optional enhancements.
metadata:
  version: "1.1.0"
  license: MIT
  author: universal-premium-web-architect
---

# Universal Premium Web Architect

Turn **one sentence** into **a complete, working, verified website**.

> "Build a premium shoe-selling website." → classified, branded, designed, built
> (storefront + backend + database + auth + admin dashboard + payments), hardened,
> tested and reported on honestly.

The user does **not** specify pages, sections, colors, animations, tables or admin
features. You infer them, apply professional defaults, and document the assumptions.
You ask **at most three** questions, only for decisions that are genuinely unsafe to guess.

---

## 1. When to activate

Activate on any request whose deliverable is a website or web application, including:

- "Build a website." / "Create an online shoe shop." / "Make a premium real estate site."
- "Build a modern SaaS platform." / "Build an advanced AI web application."
- "Create a professional business website." / "Build a full-stack SaaS product."
- "Recreate this website using my own brand: \<URL\>"
- "Build a complete restaurant website." / "Make a portfolio site." / "Launch a marketplace."

**Also activate when:** the user asks to add a storefront, cart, checkout, customer
accounts, admin panel or dashboard to an existing project, or asks to redesign an
existing site.

**Do not activate for:** a single static page with no interactivity, a pure backend
API with no UI, or a non-web deliverable. Those need a normal, focused approach.

You must **not** wait for the user to say "use this skill." The request itself is the trigger.

---

## 2. Core principles

1. **One sentence is enough.** Infer; do not interrogate. Document every assumption.
2. **Function over mockup.** Real backend, real database, real auth, real admin.
   A beautiful static page that cannot take an order is a failure.
3. **The server is the source of truth.** Prices, stock, discounts, tax, shipping and
   permissions are computed and re-checked server-side. The browser never decides them.
4. **Industry identity, not generic templates.** A luxury footwear brand must not look
   like a grocery store; a SaaS platform must not look like a storefront.
5. **Evidence over assertion.** Verify before you claim. Report what is untested as untested.
6. **Ship the boring parts properly.** Auth, RLS, permissions, error states, empty states
   and deployment config matter more than the hero animation.

---

## 3. The execution workflow

Run these steps in order. Do not skip ahead to "build" — steps 1–4 are cheap and prevent
most rework.

### Step 1 — Inspect the working directory

Determine whether you are starting fresh or extending an existing project. If code
exists, **respect its architecture** (stack, folder layout, auth, styling) and do not
silently overwrite user files. If the directory is empty or is a fresh git repo, the
default stack applies.

Default stack for a new full-stack project: **Next.js — latest stable, verify with `npm view next version` — (App Router) + React 19 +
TypeScript strict + Tailwind CSS v4 + shadcn/ui + `motion` + `lucide-react`**, with
**Supabase** (Postgres + Auth + Storage, SQL migrations, RLS), `zod` validation,
Server Actions + Route Handlers, **Vercel** for hosting.

→ `references/backend-architecture.md`, `references/supabase-security-and-architecture.md`

**Check that the stack is actually reachable before you design around it.** Confirm
the database, auth and payment providers you plan to use are available — a hosted
project, a local stack, or credentials the user has given you. If they are not,
`references/runtime-fallbacks.md` gives the ordered fallback plan: a real local
Postgres with the same schema and the same RLS, first-party session auth, and a
clearly labelled test payment adapter. Substitute infrastructure only with the
user's knowledge, and report exactly what you ran against.

### Step 2 — Classify the request

From the one sentence, derive: industry, website category, business objective, target
audience, price tier, expected user actions, public pages, private pages, admin
features, business workflows, database entities, security requirements, integrations,
design direction, animation style, responsive requirements.

→ `references/industry-archetypes.md` (20 archetype blueprints + routing table)

### Step 3 — Write the project brief

Fill in `templates/project-brief.md` and save it as `docs/project-brief.md` in the
project. This is where your inferences become explicit and checkable.

### Step 4 — Study the references (only if the user gave a URL or named a reference)

If the user supplied a reference site, inspect it before designing. Use REA and
Craft Anything when installed; otherwise use the browser/inspection tools you have.

→ `references/rea-and-craft-anything-workflow.md`, `references/nutrobite-reference-audit.md`

Respect Clean Room defaults: study what a **visitor** can see and do. Do not copy
logos, product photography, original copy or proprietary source. Recreate *patterns*
with original branding, original content and licensed or generated assets. Never
bypass auth, paywalls or access controls.

### Step 5 — Generate the design system

Derive the palette, type, spacing, radii, elevation, grid and motion tokens from the
brand positioning — do not start from a default template. Emit one token source
(Tailwind v4 `@theme` in `app/globals.css`) and use it everywhere.

→ `references/design-system-playbook.md`, `templates/design-system-template.md`

### Step 6 — Define routes, data and boundaries

Write the route map (public / account / admin), the entity list, the security
boundaries and the admin module list **before** writing components. Ten minutes here
prevents a rewrite later.

→ `references/ecommerce-blueprint.md` (or the matching archetype),
`references/database-design.md`, `references/admin-dashboard-blueprint.md`

### Step 7 — Implement the public site

Server components by default; client components only where interactivity demands it.
Build the design system, then the shared components, then the pages. Implement real
loading, empty and error states — never a spinner that never resolves.

→ `references/premium-ui-components.md`, `references/motion-animation-engineering.md`

### Step 8 — Implement the backend

Server Actions for mutations, Route Handlers for webhooks and public APIs. Validate
every input with `zod` at the boundary. Put business logic in a service layer so it is
testable and reusable by both the action and the API.

→ `references/backend-architecture.md`, `references/database-design.md`

### Step 9 — Implement auth, permissions and the admin app

Server-enforced RBAC on **every** sensitive operation. Hiding a button is not
authorization; frontend route protection is not a security boundary. The admin app is
a separate surface from the storefront, with its own layout and its own checks.

→ `references/authentication-and-rbac.md`, `references/admin-dashboard-blueprint.md`

### Step 10 — Payments and integrations

Use a provider-agnostic adapter so the vendor is swappable. Verify webhook
signatures, make handlers idempotent, recompute the amount server-side, and stay in
sandbox/test mode until real credentials are explicitly configured.

→ `references/payment-integration.md`

### Step 11 — Security pass

Work the ASVS 5.0.0 chapter list against the actual code: encoding/sanitization,
validation, frontend security, API security, file handling, authentication, session
management, authorization, tokens, OAuth/OIDC, cryptography, transport, configuration,
data protection, secure architecture, logging and error handling.

→ `references/application-security.md`, `references/supabase-security-and-architecture.md`,
`templates/security-checklist.md`

### Step 12 — Verify, refine, report

Run the gate: typecheck → lint → unit → integration → E2E → build → multi-viewport
visual review → a11y → security matrix. Fix what fails, re-run, repeat until the
acceptance criteria pass. Then write an honest completion report.

→ `references/testing-and-quality-assurance.md`, `references/accessibility-and-performance.md`,
`references/acceptance-criteria.md`, `templates/qa-checklist.md`

### Step 13 — Deploy or prepare

If credentials and authorization exist, deploy and verify. If not, prepare the config
and sanitized templates and state the remaining manual steps plainly. **Never fabricate
a deployment.**

→ `references/vercel-deployment.md`, `references/seo-and-content.md`

---

## 4. Progressive disclosure — what to load, and when

Load a document only when its trigger fires. Reading everything up front wastes
context and buries the important parts.

| Load this | When |
|---|---|
| `references/industry-archetypes.md` | Always, at Step 2 — pick the archetype(s) |
| `references/rea-and-craft-anything-workflow.md` | The user supplied a reference URL, or asks to recreate a site |
| `references/nutrobite-reference-audit.md` | You need a worked ecommerce reference audit |
| `references/design-system-playbook.md` | Step 5 — every project |
| `references/premium-ui-components.md` | Step 7 — when building UI components |
| `references/motion-animation-engineering.md` | Step 7 — when adding motion, or reviewing animation |
| `references/ecommerce-blueprint.md` | The archetype sells physical/digital goods |
| `references/footwear-ecommerce-blueprint.md` | The project is shoes/footwear specifically |
| `references/admin-dashboard-blueprint.md` | Step 6 — any project with admin surfaces |
| `references/backend-architecture.md` | Steps 8–10 — any dynamic project |
| `references/database-design.md` | Step 6 — any project with persistence |
| `references/authentication-and-rbac.md` | Step 9 — any project with accounts |
| `references/application-security.md` | Step 11 — always, before claiming done |
| `references/supabase-security-and-architecture.md` | Using Supabase, or writing RLS policies |
| `references/runtime-fallbacks.md` | The preferred stack is unreachable — no Supabase project, no Docker, no provider credentials |
| `references/payment-integration.md` | The project takes money |
| `references/seo-and-content.md` | Any public-facing site |
| `references/accessibility-and-performance.md` | Step 12 — every project |
| `references/testing-and-quality-assurance.md` | Step 12 — every project |
| `references/vercel-deployment.md` | Step 13 |
| `references/acceptance-criteria.md` | Step 12 — before reporting done |

Templates live in `templates/`; worked examples for four very different industries
live in `examples/`. Read an example when you want to see the *shape* of a finished
artifact (e.g. `examples/shoe-ecommerce-example.md`) — not to copy its content.

| Template | Use it at | Produces |
|---|---|---|
| `templates/project-brief.md` | Step 3 | The written brief: classification, assumptions, open questions |
| `templates/design-system-template.md` | Step 5 | The token sheet: palette, type, spacing, motion |
| `templates/database-schema-template.md` | Step 6 | Entities, enums, indexes, RLS inventory, migration plan |
| `templates/admin-permissions-template.md` | Step 9 | Roles, permission matrix, staff lifecycle, audit taxonomy |
| `templates/security-checklist.md` | Step 11 | The ASVS-mapped review sheet and its result table |
| `templates/qa-checklist.md` | Step 12 | Build gates, journey run sheets, result table |
| `templates/env.example.template` | Step 1 | A sanitised `.env.example` with no real values |

Worked examples — read the one closest to the request when you want to see the
*shape* of a finished artefact, never its content:

| Example | Read it when |
|---|---|
| `examples/shoe-ecommerce-example.md` | The request sells physical products with sizes and variants |
| `examples/saas-platform-example.md` | The request is a SaaS product or an AI application |
| `examples/restaurant-website-example.md` | The request is a restaurant, café or hospitality venue |
| `examples/marketplace-example.md` | The request involves more than one seller |
| `examples/real-estate-example.md` | The request is about property, listings, agents or viewings |
| `examples/portfolio-example.md` | The request is for personal work, case studies or creative practice |

---

## 5. Reference-site inspection (optional tooling)

Both tools are **optional**. If either is installed, use it; if not, use the browser
and inspection tools you already have and record the same evidence fields.

```bash
# Craft Anything — study → build → check → ready (MCP + CLI)
craft-anything-cli commands          # list all tools
craft-anything-cli rebuild <url> "Recreate this website"

# REA — evidence-first reverse engineering (MCP + CLI)
npx rea-agents setup                 # registers MCP + installs workflow instructions
npx -y rea-agents@latest analyze-javascript-application <path> --json
```

**Clean Room is the default.** Record what a visitor can see and do: pages at each
viewport, visible text, measured layout, colors, fonts, spacing, menus opened, and
observed interaction behavior. Mark every finding as **observed** / **inferred** /
**unknown**. Never present an inference as an observation.

→ `references/rea-and-craft-anything-workflow.md`

---

## 6. Hard rules

These are not suggestions. Violating them produces a broken or unsafe result.

1. **Never fabricate.** No fake testimonials, ratings, certifications, business
   addresses, or "live integration" claims. If you did not test it, say it is untested.
2. **Never trust the client.** Recompute price, discount, tax, shipping, stock and
   permissions on the server. Ignore any total sent by the browser.
3. **RLS on every exposed table**, with explicit policies. Enabling RLS without
   policies locks everyone out; a permissive policy leaks. Test with real roles.
4. **Idempotent money and orders.** Unique constraints plus idempotency keys;
   duplicate charges and duplicate fulfillment are unacceptable.
5. **Never store card data.** Use hosted checkout/fields. Record only the provider
   reference and what you legitimately may keep.
6. **Never commit secrets.** No `.env` with values, no production keys in source, no
   `service_role` key in a `NEXT_PUBLIC_*` variable.
7. **Every image needs alt text**; every form needs labels and error messages;
   every animation must be removable via `prefers-reduced-motion`.
8. **No placeholder content in a production build.** Demo data is allowed only in
   an isolated dev environment and must be labelled.
9. **Do not ask for details you can infer.** Ask only what changes the build
   materially — at most three questions.

---

## 7. Gotchas

Errors agents make without being told. Each of these has bitten a real build.

- **A cart is not universal.** Portfolios, corporate sites, blogs and most SaaS
  marketing pages get no cart, no product model and no checkout. Adding one is a
  scope bug.
- **`getSession()` is not `getUser()`.** On the server, authorization must use the
  call that verifies the token with the auth server. A decoded-but-unverified JWT is
  attacker-controlled input.
- **Enabling RLS does not create correct policies.** A table with RLS on and no
  policy denies everyone; a policy with a missing `WITH CHECK` lets any user insert
  rows they should not.
- **Price in integers.** Never floats for money. Store minor units + currency code.
- **A size selector that does not block add-to-cart is a data bug.** Validate the
  selected variant server-side at add-to-cart *and* at checkout.
- **`dangerouslySetInnerHTML` in a product description is stored-XSS risk.** Sanitize
  on write, and encode on render.
- **`next/image` without `sizes` ships oversized images** and destroys LCP.
- **Animating `height`, `box-shadow` or `filter` forces layout/paint** on every
  frame. Animate `transform` and `opacity`.
- **A `useEffect` that fetches data the server already had** doubles latency and
  causes hydration mismatch. Fetch on the server.
- **Watch out for `Date`/number formatting differences between server and client**
  rendering — they produce hydration errors that look like layout bugs.
- **`metadataBase` missing** makes OG URLs relative and breaks social previews.
- **Never claim a deployment succeeded** because a build passed locally.

---

## 8. Definition of done

A project is done only when every applicable item below is verified. Full checklist
in `references/acceptance-criteria.md`.

- [ ] Classified, brand + design system generated, brief written
- [ ] All public, account and admin routes implemented (no static placeholders)
- [ ] Database schema applied via migrations; RLS on every exposed table
- [ ] Auth + server-enforced RBAC working; authorization matrix tested per role
- [ ] Cart/checkout computes totals server-side; order creation is idempotent
- [ ] Payments in a provider adapter with signature-verified, idempotent webhooks
- [ ] Admin dashboard functional for the domain (not a generic template)
- [ ] Security checklist worked; security tests written and passing
- [ ] WCAG 2.2 AA checks pass; reduced-motion honored
- [ ] Performance budget met; no layout shift; images and fonts optimized
- [ ] SEO metadata, canonical, sitemap, robots and accurate structured data
- [ ] typecheck + lint + unit + integration + E2E + build all pass
- [ ] Reviewed at 360 / 390 / 768 / 1024 / 1440 / 1920 px; no overflow
- [ ] Zero console errors and zero failed requests during E2E
- [ ] No TODO/FIXME/placeholder strings in shipped code
- [ ] No secrets in the repository; sanitized `.env.example` present
- [ ] Honest completion report written

---

## 9. Output contract

Deliver:

1. The working project (runnable locally, buildable for production).
2. `docs/project-brief.md` — classification, decisions, assumptions, open questions.
3. `docs/completion-report.md` — **implemented / tested / unverified / missing
   credentials / known issues / deployment status**. Leave a section honestly empty
   rather than claiming success you cannot evidence.
4. The remaining manual steps (credentials, domain, DNS, provider accounts).

Use the report structure in `references/acceptance-criteria.md`.

---

## 10. Self-check before reporting

```
node scripts/validate-skill.mjs          # validates THIS skill package
```

That script validates the skill package itself, not the generated site. For a
generated site, work `templates/qa-checklist.md` item by item and keep the results
table in the completion report.
