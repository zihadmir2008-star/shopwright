# First run — the skill, installed clean, on an empty machine

What happens when somebody installs this skill into an empty directory and asks
it to build a store. This is the record of that run: how far it got, where it
needed a human, and what it cost.

**The prompt:** *"Build a premium store for handmade candles, currency USD, English only."*

---

## How the run was set up

1. A temporary directory was created, empty.
2. **Only** the `shopwright/` folder was copied into it — nothing else from this
   repository. No `showcase/`, no `tools/`, no `docs/`. The skill had to stand on
   its own.
3. `node scripts/validate-skill.mjs` was run inside the copy.
4. `node scripts/test-scaffold.mjs` was run.
5. A brief was written for the prompt above and fed to the generator.
6. The generated project was taken through its own gates.

---

## Stage by stage

| Stage | What it is | Result | Wall clock | Needed a human? |
|---|---|---|---|---|
| **0 — Scaffold** | Write the brief, run the generator | **Worked.** Exit 0. The project skeleton, three migrations, the seed, the environment template, the design tokens and the project brief were written | ~1 s | No — but see blocker 1 |
| **1 — Discover** | Classify, choose the tier, write `docs/project-brief.md` | **Worked.** The generator writes a brief skeleton carrying the store name and the niche; an agent fills in the classification and the assumptions | Agent work | No |
| **2 — Design** | One token source, used everywhere | **Worked.** `src/styles/tokens.css` was generated with colours, fonts and easing curves, checked by `scaffold:tokens` | ~0.1 s | No |
| **3 — Shape** | Routes, entities, security boundaries | **Worked.** 34 tables with 19 unique constraints, 36 check constraints, 37 foreign keys, 17 indexes and 5 triggers; 60 row-level-security policies; the route skeleton for the storefront, the account area and the admin | ~0.1 s | No |
| **4 — Sell** | Cart, pricing, checkout, payments | **Partly.** The cart, the pricing engine and the checkout action are generated, and they price server-side from the catalogue. The **payment adapter is not** — the agent writes it | Agent work | No — but see blocker 4 |
| **5 — Accounts and staff** | Authentication, sessions, the permission matrix | **Partly.** The role matrix is generated and correct. **Authentication is not** — the agent writes it, and it has to add the admin guard | Agent work | No — but see blocker 2 |
| **6 — Surface and trust** | Content, SEO, a11y, email, legal | **Partly.** The legal pages, the metadata and the loading and error states are generated. The rest is agent work | Agent work | No |
| **7 — Ship** | Environments, secrets, CI, rollback | **Cannot complete here.** No deployment credentials exist in this environment | — | **Yes — a human, with credentials** |
| **8 — Verify and report** | The security gate, then the QA gate | **Partly.** The build gates ran and passed. The security gate could be worked against the skeleton but not against a running application — see [`docs/security-report-example.md`](security-report-example.md) | ~2 min | No |

### The gates on the generated project

```
npm install     exit 0
npm run typecheck   exit 0
npm run lint        exit 0
npm test            56 passed (56)   exit 0
npm run build       exit 0
```

### The skill's own gates, on the clean copy

These are the numbers that run produced. The current numbers are in
[docs/validation.md](validation.md).

```
node scripts/validate-skill.mjs
  119 passed  0 warning(s)  0 failure(s)
  Skill package is valid.

node scripts/test-scaffold.mjs
  62 passed  0 failure(s)
  The scaffold generator emits what it should.
```

The validator reported one thing worth repeating: `repo:skip — Not a git
checkout — the repository-wide checks were skipped.` The skill package
validates on its own, but the **repository-wide** checks — no committed
secrets, no committed screenshots, no Bengali outside `docs/bn/` — only run
inside a checkout. That is correct behaviour, and it is worth knowing that a
copy of the folder on its own is checked more lightly.

---

## What it cost

### Wall clock

| Part | Time |
|---|---|
| The skill's own gates (validate, test-scaffold) | ~3 s |
| Generating the project | ~1 s |
| `npm install` | ~60 s |
| Typecheck, lint, tests | ~20 s |
| Production build | ~40 s |
| **The mechanical part, end to end** | **about 2 minutes** |

The two minutes are almost entirely `npm install` and the production build.
Generating the skeleton is instant.

### Token cost

**An exact per-stage token count is not available**, and inventing one would be
worse than saying so. What can be stated honestly is the *context each stage
requires*, which is what actually drives the cost:

| Stage | Context the agent must hold | Rough size |
|---|---|---|
| 0 — Scaffold | The brief schema, the generator's own help | Small — the schema is about 6 kB |
| 1 — Discover | `modules/01-discovery-and-brief.md`, `stack-tiers.md`, the brief template | About 30 kB |
| 2 — Design | `modules/02-brand-and-design-system.md`, `design-system-playbook.md`, `measured-layout-rules.md` | About 72 kB |
| 3 — Shape | `modules/03`, `modules/04`, `database-design.md`, `ecommerce-blueprint.md` | About 165 kB |
| 4 — Sell | `modules/05`–`modules/08`, `payment-integration.md` | About 100 kB |
| 5 — Accounts and staff | `modules/09`, `modules/10`, `authentication-and-rbac.md`, `admin-dashboard-blueprint.md` | About 152 kB |
| 6 — Surface and trust | Nine module files plus four references | About 235 kB |
| 7 — Ship | Four module files plus four references | About 120 kB |
| 8 — Verify | The 115 kB quick gate, plus the application-security and QA references | About 195 kB |

The point of the routing table in `SKILL.md` is visible in that table: **no
stage needs the whole package**. The largest single stage loads about 235 kB of
reference material, and a careful agent that loads only what its stage needs
never holds more than that.

Two of the largest documents — `industry-archetypes.md` (78 kB) and
`ecommerce-blueprint.md` (65 kB) — are loaded only when their trigger fires.
The e-commerce fast path does not touch `industry-archetypes.md` at all.

---

## Where it needed a human

**Once, and only once: stage 7.** The deployment needs credentials that do not
exist in this environment. Everything else — the brief, the brand, the
catalogue, the copy, the payment adapter, the authentication — is work an agent
does without asking.

The skill allows **at most three questions**, for decisions that are genuinely
unsafe to guess. This run needed none of them, because the prompt fixed the
two that matter:

- **Currency** — given (USD).
- **Locale** — given (English only).
- **Everything else** — inferred and written into the brief, as the skill
  requires: tax exclusive at 20 %, a domestic and an international shipping
  zone, card and cash on delivery, Tier 1.

---

## The blockers

Each one is a thing that stopped the run from reaching "done" without help.
Four are fixed in this branch; the rest are open.

1. **The generator rejected a brief written with a UTF-8 byte order mark.**
   PowerShell 5.1's `Set-Content -Encoding UTF8` writes a BOM, and Notepad
   can add one. The generator failed with
   `Unexpected token '﻿', "﻿{" is not valid JSON` — a message that tells the
   person who wrote the brief nothing. **Fixed in this branch:** the generator
   now strips a leading BOM before parsing. It was found by running the skill
   for real, not by reading the code.

2. **The generated admin surface has no authentication guard.**
   `src/app/admin/layout.tsx` renders the back-office to anyone who requests
   `/admin`, and no route calls `assertPermission`. An agent that serves the
   skeleton before writing authentication has published an admin panel.
   *Severity: Critical.* **Fixed in this branch:** the generated project now ships
   a guard that denies by default, a signed session it trusts, and a registry of
   every back-office file with the permission it needs. The scaffold regression
   test fails when a file under `src/app/admin` is missing from the registry or
   does not call the guard, and the generated project's own tests cover the
   anonymous, customer, staff-without and staff-with cases. The sign-in flow that
   issues the session is still stage 5, and still to be built.

3. **Thirty-three write policies across sixty row-level-security policies state no `WITH CHECK` clause, and six customer write policies were never emitted at all.**
   A policy with only a `USING` clause restricts reads but not writes, so a
   row can be written with values the read policy would have hidden. Every
   write policy needs one. The six dropped policies meant a shopper could not
   write their own address book, cart or wishlist, and the cart rule matched
   every anonymous cart, so one browser session could read another's basket.
   *Severity: High.* **Fixed in this branch:** the generator emits 66 policies,
   all 42 of which permit a write state a `WITH CHECK`, and the customer write
   policies are emitted again with the anonymous cart bound to its own session
   key. A new gate applies the generated migrations to a real PostgreSQL and
   fails against the pre-fix migration and passes against this one.

4. **Stage 4 needs a payment-provider decision.** The adapter is not
   generated — the agent writes it — and the shape of the provider decides the
   shape of the adapter. This is one of the three questions the skill allows
   itself to ask. In this run it was inferred from the brief and the adapter
   was written against the provider-neutral contract.

5. **The security gate cannot be worked to "verified" against a skeleton.**
   Sixty of the checks need a running application, a database, a provider
   account or a deployment. A generated skeleton can honestly answer about a
   third of them. The worked example
   ([`docs/security-report-example.md`](security-report-example.md)) shows what
   an honest report of that looks like: 21 verified, 4 partly verified, 26
   not verified, 21 not applicable.

6. **Stage 7 cannot complete without credentials.** No Vercel account, no
   managed PostgreSQL, no domain, no payment provider, no email provider. The
   runbook in [`docs/deployment.md`](deployment.md) is written for the human who
   has them.

7. **A manual accessibility pass is still missing.** The automated axe-core
   pass over the reference storefront found no violations
   ([`docs/accessibility.md`](accessibility.md)), but no screen reader was used.
   The generated skeleton was not audited at all, because it was never
   rendered in a browser.

8. **The repository-wide validator checks need a checkout.** A copy of the
   `shopwright/` folder on its own is validated more lightly than the repository
   is. The skill cannot see the repository-wide rules from inside the package,
   and it should not pretend to.

---

## The honest summary

The skill installs cleanly, validates itself, and produces a project that
passes its own typecheck, lint, test and build gates in about two minutes,
from a one-sentence prompt, with no human in the loop.

It does **not** produce a finished store on its own. It produces a correct,
tested skeleton with the security model, the pricing rules and the role matrix
already in place, and it hands the rest to the agent — who then has to build
the authentication, the payment adapter, the catalogue and the copy, and prove
each one.

The first run found one defect in the generator itself and two in the surface it
generates. All three are fixed now, and each fix is proved by a test that fails
before it and passes after. That is what running it for real is for.
