# How it works

The skill is a **13-step workflow**, not a prompt template. Each step says what
to do, which reference to load, and what closes the step. This document
expands each step with the reasoning that is too long for `SKILL.md`.

---

### 1 · Inspect the working directory

**Why first.** Extending an existing project and starting a new one are
different jobs. If code already exists, its stack, folder layout, auth and
styling are decisions somebody already made; silently replacing them is the
single most expensive mistake an agent can make.

**Also check the stack is reachable.** Confirm the database, auth and payment
providers you plan to use actually exist. If they do not, follow
`references/runtime-fallbacks.md` before you design around them.

→ `references/backend-architecture.md`, `references/supabase-security-and-architecture.md`

---

### 2 · Classify the request

From one sentence, derive sixteen things: industry, website category, business
objective, audience, price tier, expected user actions, public pages, private
pages, admin features, workflows, entities, security requirements,
integrations, design direction, animation style and responsive requirements.

Then pick the archetype. `references/industry-archetypes.md` documents twenty
of them with a routing table.

**Why sixteen.** Every later step reads from this list. A page list with no
"private pages" entry becomes an admin dashboard nobody scoped. A price tier
with no "expected user actions" becomes a storefront with nothing to do.

→ `references/industry-archetypes.md`

---

### 3 · Write the project brief

Fill `templates/project-brief.md` and save it as `docs/project-brief.md` in the
project.

**Why write it down.** Assumptions that live only in your head cannot be
checked by anyone else, including you in an hour. The brief is where "we are
assuming premium price tier, single currency, no subscription" becomes a
sentence a human can disagree with.

→ `templates/project-brief.md`

---

### 4 · Study the reference (only if one was given)

Inspect the reference site as a visitor: pages at each width, visible text,
measured layout, colours, fonts, spacing, menus opened, interaction behaviour.
Mark every finding **observed**, **inferred** or **unknown**.

If REA or Craft Anything are installed, use them; if not, use the browser and
record the same fields. Never present an inference as an observation.

**Clean Room.** Study what a visitor can see and do. Recreate *patterns* with
original branding, original content and licensed or generated assets. Never
copy logos, photography or proprietary copy.

→ `references/rea-and-craft-anything-workflow.md`

---

### 5 · Generate the design system

Derive the palette, type scale, spacing, radii, elevation, grid and motion
tokens from the brand positioning — not from a default template. Emit one
token source and use it everywhere.

**Why one source.** Two sources of truth means the button colour on the
homepage and the button colour on the product page drift apart within a day.

→ `references/design-system-playbook.md`, `templates/design-system-template.md`

---

### 6 · Define routes, data and boundaries

Write the route map, the entity list, the security boundaries and the admin
module list **before** writing components.

**Why.** Ten minutes here prevents a rewrite later. It also makes the
authorization model reviewable: you can see which routes are public, which
need a session, and which need a permission, before there is any code to read.

→ `references/ecommerce-blueprint.md` (or the matching archetype),
`references/database-design.md`, `references/admin-dashboard-blueprint.md`,
`templates/database-schema-template.md`

---

### 7 · Implement the public site

Server components by default; client components only where interactivity
demands them. Design system, then shared components, then pages.

Build the **real** loading, empty and error states. A spinner that never
resolves is not a loading state.

→ `references/premium-ui-components.md`, `references/motion-animation-engineering.md`

---

### 8 · Implement the backend

Server Actions for mutations, Route Handlers for webhooks and public APIs.
Validate every input with `zod` at the boundary. Put business logic in a
service layer so it is testable and reusable from both.

→ `references/backend-architecture.md`, `references/database-design.md`

---

### 9 · Implement auth, permissions and the admin app

Server-enforced RBAC on **every** sensitive operation. A hidden button is not
authorization; frontend route protection is not a security boundary.

The admin is a separate surface with its own layout, its own navigation and its
own density — not the storefront with a different page.

→ `references/authentication-and-rbac.md`, `references/admin-dashboard-blueprint.md`,
`templates/admin-permissions-template.md`

---

### 10 · Payments and integrations

Use a provider-agnostic adapter so the vendor can change. Verify webhook
signatures, make handlers idempotent, recompute the amount server-side, and
stay in sandbox mode until real credentials are explicitly configured.

→ `references/payment-integration.md`

---

### 11 · Security pass

Work the OWASP ASVS 5.0.0 chapter list against the code that actually exists:
encoding, validation, frontend security, API security, file handling,
authentication, session management, authorization, tokens, OAuth/OIDC,
cryptography, transport, configuration, data protection, secure architecture,
logging and error handling.

**Prove the negative.** A policy that reads correctly is not a policy that
works. Write a test that expects the database to *refuse* a cross-tenant read.

→ `references/application-security.md`, `references/supabase-security-and-architecture.md`,
`templates/security-checklist.md`

---

### 12 · Verify, refine, report

Run the gate in order: typecheck → lint → unit → integration → E2E → build →
multi-viewport visual review → accessibility → security matrix. Fix what
fails, re-run, repeat until the acceptance criteria pass.

Then write an honest report: implemented, tested, unverified, missing
credentials, known issues, deployment status. Leave a section empty rather
than claiming success you cannot evidence.

→ `references/testing-and-quality-assurance.md`,
`references/accessibility-and-performance.md`, `references/acceptance-criteria.md`,
`templates/qa-checklist.md`

---

### 13 · Deploy or prepare

If credentials and authorisation exist, deploy and verify the deployed URL. If
not, prepare the configuration, write the sanitised environment template, and
state the remaining manual steps plainly.

**Never fabricate a deployment.** A build that passes locally is not a
deployment.

→ `references/vercel-deployment.md`, `references/seo-and-content.md`

---

## The traps this workflow exists to avoid

They are not hypothetical. Each of these was hit during the build that
produced the release in this repository.

| Trap | What it costs |
|---|---|
| Connecting as the table owner | Every RLS policy silently stops mattering, and your security tests prove nothing. |
| Reading `cookies()` back after writing it in the same request | A guest cart is created and then read back as empty. The symptom looks like "add to cart does nothing". |
| A `BEFORE UPDATE` trigger on a table with no `updated_at` | The second seed run fails with a plpgsql error that names no column. |
| Grouping a facet by `label, sort` when the sort position differs per run | The same size appears three times, and React logs a duplicate-key error. |
| A policy that covers staff reads but not public reads | The storefront cannot see stock, so every size shows as sold out — and the bug is in the database, not the UI. |
| Hardcoding "Next.js 15" in a skill | The day Next.js 16 removes an API, every project built from the skill breaks the same way. |
| Three documents naming the same table three ways | An agent following all three cannot satisfy them at once. |
