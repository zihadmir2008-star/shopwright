# shopwright

**Turn one sentence into a complete, working, verified store.**

> "Build a premium store for hand-made leather bags."

The agent reads that, classifies the request, generates the brand and the design
system, scaffolds and builds the storefront **and the backend, the database,
authentication, the admin back-office and the payments**, hardens it against a
mergeable security gate, tests it across six viewports, and reports honestly on what
it built and what it could not verify.

This is a portable [Agent Skills](https://agentskills.io) package — it works with any
agent that supports the open Agent Skills format, and it does not depend on one vendor.

E-commerce is the primary path. Other industries are secondary archetypes and are
loaded only when the request is not e-commerce.

---

## What it does

| Capability | Covered by |
|---|---|
| Industry classification from a one-sentence request | `references/industry-archetypes.md` (20 archetypes) |
| Brand identity and design-system generation | `references/design-system-playbook.md` |
| Premium UI component engineering | `references/premium-ui-components.md` (33 components) |
| Motion and animation engineering | `references/motion-animation-engineering.md` |
| Responsive frontend development | `references/accessibility-and-performance.md` |
| Backend architecture and API design | `references/backend-architecture.md` |
| Database design and migrations | `references/database-design.md` |
| Authentication and RBAC | `references/authentication-and-rbac.md` |
| Admin dashboards | `references/admin-dashboard-blueprint.md` (12 modules) |
| Ecommerce architecture | `references/ecommerce-blueprint.md` (28 pages) |
| Footwear / shoe commerce | `references/footwear-ecommerce-blueprint.md` |
| Payment integration | `references/payment-integration.md` |
| Security hardening | `references/application-security.md` (OWASP ASVS 5.0.0) |
| Supabase architecture and RLS | `references/supabase-security-and-architecture.md` |
| SEO and content intelligence | `references/seo-and-content.md` |
| Accessibility and performance | `references/accessibility-and-performance.md` |
| Automated testing and QA | `references/testing-and-quality-assurance.md` |
| Deployment preparation | `references/vercel-deployment.md` |
| Production readiness assessment | `references/acceptance-criteria.md` |
| Post-build visual refinement | `references/testing-and-quality-assurance.md` (§13 The REFINE loop) |
| Reference-site research | `references/rea-and-craft-anything-workflow.md` |
| The twenty e-commerce modules | `references/modules/01-…` through `references/modules/20-…` |
| Project skeleton generator | `scripts/scaffold.mjs` + `templates/brief.schema.json` |
| Mergeable security gate | `references/security-quick-gate.md` (27 baseline + the e-commerce gaps) |
| The premium quality bar | `references/premium-quality-bar.md` |
| Stack tiers and what "untested stack" means | `references/stack-tiers.md` |
| Measured layout geometry | `references/measured-layout-rules.md` |

**20 module specifications, a scaffold generator, a security gate, 20 industry
blueprints, 33 component specs, 28 commerce pages, 12 admin modules, 17 ASVS chapters.**

---

## Install

A skill is just a folder containing a `SKILL.md`. Copy the whole folder into the
agent's skills directory — **including** `references/`, `templates/`, `scripts/` and
`examples/`, because the skill loads them on demand.

### Universal (works for every compatible agent)

```bash
# 1. Copy the package into the agent's skills folder
cp -R shopwright <agent-skills-dir>/shopwright

# 2. Restart the agent (or start a new session) so it discovers the skill
```

### Per-agent locations

The exact path differs by client, and clients change it between versions. Check your
agent's current documentation for the authoritative location:

- **Claude Code** — personal: `~/.claude/skills/shopwright/`
  · project: `.claude/skills/shopwright/`
- **Other clients** — see the [Agent Skills client showcase](https://agentskills.io/clients)
  for each client's install path and supported skills directory.
- **Clients without skills support** — copy `SKILL.md` into your instruction file
  (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`, …) and point it at the `references/`
  folder, or convert the frontmatter into the client's rule format.

> **Verify before you install.** The Agent Skills format is open and the client list is
> long and moving. The links above are the authoritative sources.

### Validate the package after installing

```bash
node scripts/validate-skill.mjs
```

Checks the frontmatter contract, that every expected file exists and is non-empty, that
there are no unfilled placeholder markers, that all internal references resolve, and that
no credential-shaped strings are committed. Exit code `0` = valid, `1` = failures.

```
node scripts/validate-skill.mjs --json     # machine-readable
node scripts/validate-skill.mjs --quiet    # failures + summary only
```

---

## Use it

Ask for a website in plain language. **Do not say "use the skill"** — the description is
what triggers activation.

```
Build a premium shoe-selling website.
Create a luxury fashion ecommerce site with size selection.
Build a modern SaaS platform for AI document analysis.
Make a premium real estate website with property search.
Build a complete restaurant website with a menu and table booking.
Recreate https://example.com using my own brand.
Build a marketplace for handmade sellers.
```

The agent will classify the request, write a brief, build the app, verify it, and hand
back a working project plus `docs/project-brief.md` and `docs/completion-report.md`.

---

## Package layout

```
shopwright/
├── SKILL.md                       Activation, the E-commerce Fast Path, the cost budget
├── README.md                      This file
├── CHANGELOG.md
├── LICENSE                        MIT
│
├── references/                    Loaded on demand — the technical spine
│   ├── modules/                   The twenty e-commerce module specifications
│   │   ├── 01-discovery-and-brief.md
│   │   ├── 02-brand-and-design-system.md
│   │   ├── 03-information-architecture.md
│   │   ├── 04-catalogue.md
│   │   ├── 05-cart-and-pricing.md
│   │   ├── 06-checkout-and-orders.md
│   │   ├── 07-payments.md
│   │   ├── 08-inventory-and-fulfilment.md
│   │   ├── 09-customer-accounts.md
│   │   ├── 10-admin-back-office.md
│   │   ├── 11-cms-and-marketing.md
│   │   ├── 12-seo-and-discoverability.md
│   │   ├── 13-performance.md
│   │   ├── 14-accessibility.md
│   │   ├── 15-internationalisation.md
│   │   ├── 16-analytics-and-consent.md
│   │   ├── 17-email-and-notifications.md
│   │   ├── 18-legal-and-trust.md
│   │   ├── 19-deployment-and-operations.md
│   │   └── 20-qa-and-release-gate.md
│   ├── security-quick-gate.md      27 baseline checks + the e-commerce gaps
│   ├── premium-quality-bar.md      The checkable definition of premium
│   ├── stack-tiers.md              Tier 1, Tier 2, Tier 3
│   ├── measured-layout-rules.md    Abstract, measured layout geometry
│   ├── industry-archetypes.md      20 industry blueprints + classification
│   ├── design-system-playbook.md  Palette, type, tokens, anti-generic rules
│   ├── premium-ui-components.md    33 component specifications
│   ├── motion-animation-engineering.md   Animation system + reduced motion
│   ├── ecommerce-blueprint.md      28-page commerce architecture
│   ├── footwear-ecommerce-blueprint.md   Shoe sizing, stock and fit
│   ├── admin-dashboard-blueprint.md      12 admin modules + RBAC
│   ├── backend-architecture.md     Services, APIs, jobs, adapters
│   ├── database-design.md          Schema, DDL, indexes, migrations
│   ├── authentication-and-rbac.md  Sessions, roles, server enforcement
│   ├── application-security.md     OWASP ASVS 5.0.0 mapped to controls
│   ├── supabase-security-and-architecture.md  RLS, storage, service-role
│   ├── payment-integration.md      Adapters, webhooks, idempotency
│   ├── seo-and-content.md
│   ├── runtime-fallbacks.md    When Supabase/Docker/credentials are missing                Metadata, JSON-LD, content honesty
│   ├── accessibility-and-performance.md  WCAG 2.2 AA + Core Web Vitals
│   ├── testing-and-quality-assurance.md  The verify/refine loop
│   ├── vercel-deployment.md              Environments, CI, rollback
│   ├── rea-and-craft-anything-workflow.md  Reference inspection, Clean Room
│   └── acceptance-criteria.md            The definition of done
│
├── templates/                     Artifacts the agent fills in
│   ├── brief.schema.json                 The brief contract
│   ├── brief.example.json                A worked brief
│   ├── project-brief.md
│   ├── design-system-template.md
│   ├── database-schema-template.md
│   ├── admin-permissions-template.md
│   ├── security-checklist.md
│   ├── qa-checklist.md
│   └── env.example.template
│
├── scripts/
│   ├── validate-skill.mjs        Dependency-free package validator
│   ├── scaffold.mjs              Generates a project skeleton from a JSON brief
│   └── test-scaffold.mjs         Proves the generator still emits what it should
│
├── templates/scaffold/           The file templates the generator fills in
│
└── examples/                      Worked output for briefs very different from each other
    ├── shoe-ecommerce-example.md
    ├── saas-platform-example.md
    ├── restaurant-website-example.md
    ├── marketplace-example.md
    ├── real-estate-example.md
    └── portfolio-example.md
```

---

## How it works

**1 · Classify.** Sixteen determinations from the one sentence — industry, website
category, business objective, target audience, price tier, expected user actions,
public pages, private pages, admin features, business workflows, database entities,
security requirements, integrations, design direction, animation style and
responsive requirements. Then pick an
archetype from the 20 blueprints. A luxury footwear store gets a footwear blueprint; a
SaaS product gets a software-product blueprint, not a storefront.

**2 · Brief.** The inferences become an explicit, checkable
`docs/project-brief.md` with assumptions and open questions attached.

**3 · Design.** Brand personality → OKLCH palette with contrast math → type pairing →
spacing, radii, elevation, grid → one Tailwind CSS `@theme` token source used by every
component. Anti-generic rules are explicit, so the result does not look like a default
AI landing page.

**4 · Build.** Real Server Components, Server Actions, Route Handlers, Postgres
migrations, RLS policies, session-based auth, server-enforced RBAC, a domain-appropriate
admin app, and payment adapters behind a provider-neutral interface.

**5 · Verify.** typecheck → lint → unit → integration → E2E → build → six-viewport
visual review → axe-core → authorization matrix → console/network hygiene. Failures are
fixed and the loop repeats.

**6 · Report.** An honest completion report: implemented, tested, unverified, missing
credentials, known issues, deployment status. Empty sections stay empty.

### The non-negotiables

- The server computes every price, discount, tax, shipping and permission. The browser
  never decides them.
- RLS is enabled on every exposed table, with explicit policies, tested per role.
- Money and order creation are idempotent — no duplicate charges, no double fulfillment.
- No card data is ever stored.
- No secrets in the repository; a sanitized `.env.example` is produced instead.
- Every image has alt text, every form has labels and error messages, every animation
  is removable via `prefers-reduced-motion`.
- No fake testimonials, ratings, certifications or "live integration" claims. If it was
  not tested, the report says it was not tested.

---

## Compatibility

| Aspect | Support |
|---|---|
| Agent format | Agent Skills (open standard) — any client that supports `SKILL.md` |
| Node.js | 18+ for `scripts/validate-skill.mjs` (optional; the skill itself is instructions) |
| Network | Needed for research and dependency installation |
| Optional tooling | [REA](https://github.com/morluto/rea) and [Craft Anything](https://github.com/storytold/craft-anything) for evidence-based reference inspection — the skill degrades gracefully without them |
| Generated stack | Next.js App Router · React · TypeScript strict · Tailwind CSS · shadcn/ui · Supabase · Vercel — all at the current stable release — and the skill respects an existing project's architecture instead |

The skill deliberately **does not pin dependency versions** in its documentation. It
instructs the agent to install the latest stable release, pin it, and verify the current
API in the official documentation before use. Pinning stale versions in a reusable skill
guarantees breakage.

---

## Known limitations

- **REA and Craft Anything were not exercised end-to-end** in the environment where this
  package was built — neither was installed. Their documented workflows are integrated
  by reference; the skill instructs the agent to fall back to browser-based inspection
  with the same evidence fields.
- **Payment provider specifics are not hardcoded.** Adapter *interfaces*, state machines,
  idempotency and webhook verification are fully specified; provider endpoint and field
  details must be read from the provider's current official documentation.
- **No version pinning**, by design — see Compatibility above.
- **The package does not build a website for you.** It is the instruction set that makes
  an agent build one well. Running it produces a project, not a hosted site.
- **Deployment requires your credentials.** The skill prepares configuration, migrations
  and sanitized templates, and deploys only when authorized — it never claims a
  deployment it did not perform.

---

## License

MIT — see [LICENSE](LICENSE).

Built on research from these public sources (verified 2026-11-30):

- [REA — Reverse Engine Anything](https://github.com/morluto/rea) (MIT)
- [Craft Anything](https://github.com/storytold/craft-anything) (MIT OR Apache-2.0)
- [Agent Skills specification](https://agentskills.io/specification)
- [OWASP ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/)
  (30 May 2025)
- [nutrobite.com](https://nutrobite.com/) — inspected publicly as a Clean Room reference;
  no logos, imagery, copy or code from it is reproduced in this package.
