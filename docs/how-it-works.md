# How it works

The skill is a **fixed plan with nine stages**, not a prompt template. Each stage
says what to do, which reference to load, and what closes the stage. This document
expands each stage with the reasoning that is too long for `SKILL.md`.

The plan is e-commerce-first. Other industries exist as secondary archetypes and
are loaded only when the request is not e-commerce — they must never add weight
to the e-commerce path.

---

### 0 · Scaffold the skeleton

**Why first.** A blank directory is the most expensive place to start. The
generator writes the folder layout, the environment template, the SQL
migrations, the row-level-security policies, the design tokens and the test
stubs — and the agent fills in the brand, the catalogue and the copy.

**Why a brief.** The brief is the smallest possible statement of intent: the
store name, the niche, the currency, the locales, the payment providers, the
shipping zones, the tax mode, the tier and the optional surfaces. It is validated
before anything is written, so a bad brief fails in seconds rather than after a
thousand lines of code.

```bash
node scripts/scaffold.mjs --brief my-brief.json --out ./my-store
```

**What it does not do.** It does not choose a product catalogue, write marketing
copy, pick a photography style or decide what the store is actually good at. The
brief says what it is; the agent makes it worth buying.

→ `templates/brief.schema.json`, `templates/brief.example.json`

---

### 1 · Discover and decide

Classify the request, choose the stack tier, and write the brief into the
project as `docs/project-brief.md`.

**Why write it down.** Assumptions that live only in your head cannot be checked
by anyone else, including you in an hour. The brief is where "we are assuming a
premium price tier, a single currency, no subscription" becomes a sentence a
human can disagree with.

**The three-question limit.** Ask about a decision only when guessing wrong would
be unsafe or expensive — never about something that can be inferred and then
recorded as an assumption. A question you did not need to ask costs the user
attention that a question you did need will not get.

**The tier.** Tier 1 is fully specified and exercised by CI. Tier 2 is
stack-neutral with adapter notes. Tier 3 is allowed, and the report must label it
"untested stack" and list what was not verified.

→ `references/modules/01-discovery-and-brief.md`, `references/stack-tiers.md`,
`templates/project-brief.md`

---

### 2 · Brand and design system

Derive the palette, the type, the spacing, the radii, the elevation, the grid and
the motion from the brand positioning — not from a default template.

**Why one token source.** A component that needs a colour the token sheet does not
have is a bug in the token sheet. One file, one source, every component inherits
the change.

**Why the contrast numbers are in the token sheet.** A palette is not a design
until it has been checked against the contrast ratios. Writing them into the
sheet means the check happens once, at the point where the value is decided.

**Why original imagery.** A competitor's photography in a store that claims to be
its own is not a shortcut, it is a liability. Generate vector artwork from code
or commission it.

→ `references/modules/02-brand-and-design-system.md`,
`references/design-system-playbook.md`, `references/measured-layout-rules.md`,
`templates/design-system-template.md`

---

### 3 · Shape the information architecture

Write the route map, the entity list and the security boundaries **before**
writing a component.

**Why this order.** The route map is where the audience of every surface is
decided. A page list with no "private pages" entry becomes an admin dashboard
nobody scoped. A price tier with no "expected user actions" becomes a storefront
with nothing to do.

**Why the boundaries matter more than the routes.** Public, account and admin are
three different trust levels. The admin is a separate application surface, with
its own layout and its own session. A route group changes routing, not
authorisation — and the brief says so, so nobody mistakes the folder for the
control.

→ `references/modules/03-information-architecture.md`,
`references/modules/04-catalogue.md`, `references/database-design.md`,
`references/ecommerce-blueprint.md`, `templates/database-schema-template.md`

---

### 4 · Sell

The cart, the pricing engine, the checkout, the order state machine, the payment
adapter and the stock.

**Why the server recomputes everything.** The browser is a display. A total that
the browser produces is a number the customer chose. Every total is recomputed
from the database at add-to-cart, at cart render and again at the checkout, and
the request carries identifiers and quantities rather than money.

**Why money is an integer.** A float cannot represent 0.1 exactly, and a
currency has no third decimal place. Minor units plus a currency code is the
only representation that survives a round trip.

**Why the order is idempotent.** A double click, a lost connection and a
retried request all look the same to the server. A unique idempotency key on the
order is what turns three attempts into one order and one charge.

**Why the stock decrement is conditional.** A read-then-write lets two shoppers
take the last item. An `update … where on_hand >= n` inside the transaction
cannot.

→ `references/modules/05-cart-and-pricing.md`,
`references/modules/06-checkout-and-orders.md`, `references/modules/07-payments.md`,
`references/modules/08-inventory-and-fulfilment.md`,
`references/payment-integration.md`

---

### 5 · Accounts and staff

Registration, login, verification, recovery, sessions, and the privacy tools that
let a customer export or delete their own data. Then the staff back-office: its
own layout, its own modules, its own role and permission matrix, and its own
audit log.

**Why the session token is stored hashed.** A database dump should not contain a
usable session. The cookie carries 32 random bytes; the database carries only
their SHA-256 hash.

**Why the admin is separate.** Sharing a cookie domain between the shop and the
back-office is a common cause of privilege bleed. A customer-side scripting bug
should not reach a staff session.

**Why every write is audited.** The audit log is what makes a mistake investigable
rather than merely arguable.

→ `references/modules/09-customer-accounts.md`,
`references/modules/10-admin-back-office.md`,
`references/authentication-and-rbac.md`, `references/admin-dashboard-blueprint.md`,
`templates/admin-permissions-template.md`

---

### 6 · Surface and trust

Content, SEO, performance, accessibility, internationalisation, analytics,
email and the legal pages.

**Why the legal pages are templates.** The skill supplies the structure and the
checklist, never the words, and every template is marked "review with a lawyer".
A generated privacy policy presented as final is worse than an absent one.

**Why the consent default is nothing.** No measurement until the visitor agrees.
And the agreement is enforced on the server too, so a blocked tracker is not the
only thing standing between a visitor and a data collection.

**Why performance has numbers.** "Fast" is not a budget. The Core Web Vitals
budget, the transfer budget and the bundle budget are numbers that fail a build.

→ `references/modules/11-cms-and-marketing.md` through
`references/modules/18-legal-and-trust.md`, `references/premium-quality-bar.md`,
`references/seo-and-content.md`

---

### 7 · Ship

Environment separation, secrets, the pipeline, migrations in the release path,
backups, monitoring, rollback and incident readiness.

**Why migrations run before the new code serves.** Every migration must be
backwards compatible with the code that is still running. That is what makes a
rollback possible: the old code has to survive the new schema.

**Why environments are separate.** A preview environment pointing at the
production database is a single mistake away from a disaster, and the connection
string is the thing to check every time.

→ `references/modules/19-deployment-and-operations.md`,
`references/modules/20-qa-and-release-gate.md`, `references/vercel-deployment.md`,
`references/backend-architecture.md`, `references/runtime-fallbacks.md`

---

### 8 · Verify and report

Work the security gate, run the quality gates, review the viewports, and write
the completion report.

**Why the gate comes first.** Every check in the gate states its severity, its
implementation and, crucially, **how to test it**. A check with no test method is
a wish. The result table is the artefact, and it records the evidence.

**Why the report says what was not verified.** A missing test is not a pass. The
report's "not verified" section is never empty, because there is always something
that was not run, and saying so is the whole point.

**What the report contains.** Implemented, tested, unverified, missing
credentials, known issues, deployment status, and the remaining manual steps. It
ends with: "This report is a review, not a guarantee of security."

→ `references/security-quick-gate.md`, `references/application-security.md`,
`references/testing-and-quality-assurance.md`,
`references/accessibility-and-performance.md`, `references/acceptance-criteria.md`,
`templates/security-checklist.md`, `templates/qa-checklist.md`

---

## The cost budget

The stages are ordered by value, not by dependency. A store that cannot take an
order is worth less than a perfect hero section.

**What to skip for an MVP.** No search index — use `ILIKE` until it hurts. No
multi-currency engine. No review moderation queue. No multi-warehouse inventory.
No loyalty programme. No i18n framework; one locale plus a seam is enough. No
component library before the design tokens exist.

**What to batch into one turn.** Design tokens with the layout primitives. The
schema with the migrations, the policies and the seed. The cart service with its
tests. The checkout form with its validation and its test. The admin shell with one
working module and its permission check. One coherent artefact is one unit of work,
not several.

---

## What the agent hands back

1. **The working project** — runnable locally, buildable for production.
2. **`docs/project-brief.md`** — the classification, the decisions, the assumptions
   and the open questions.
3. **`docs/completion-report.md`** — implemented, tested, unverified, missing
   credentials, known issues, deployment status.
4. **The remaining manual steps** — credentials, domain, DNS, provider accounts.
