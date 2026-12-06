<div align="center">

<img src="docs/media/logo.svg" alt="Shopwright" width="120"/>

# Shopwright

**One prompt. A complete store.**

An agent skill that takes a single sentence — *"build a premium store for hand-made
leather bags"* — and produces a brand, a design system, a working full-stack
storefront with a real database and server-enforced permissions, a checkout with
provider-agnostic payments, an admin back-office, an automated test suite, and an
honest report on what was and was not verified.

**[github.com/zihadmir2008-star/universal-premium-web-architect](https://github.com/zihadmir2008-star/universal-premium-web-architect)** ·
[CI runs](https://github.com/zihadmir2008-star/universal-premium-web-architect/actions) ·
[Docs](docs/) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

</div>

---

## The motion

[![Shopwright motion explainer — poster frame. Opens the 1920x1080 MP4.](docs/media/motion/shopwright-motion-poster.png)](docs/media/motion/shopwright-motion.mp4)

![Shopwright motion explainer: the wordmark, then one sentence typing itself into a terminal field while the design tokens resolve underneath it.](docs/media/motion/shopwright-motion.gif)

The poster frame links to the **MP4** (1920×1080, 36 s, silent). The **GIF** plays
inline on GitHub (960×540, 20 fps, 6 s, looping) and opens on the title card so
the first frame is legible rather than black.

Both are generated entirely from code and original shapes — no screenshots, no
stock footage, no third-party logos. The source lives in
[`tools/motion/`](tools/motion/) and renders with one command. A
[text alternative](docs/media/motion/alt-text.md) is provided.

---

## What it actually is

Two things, and the second one is the proof of the first.

| | |
|---|---|
| **`shopwright/`** | The skill: a fast path, twenty module specifications, a scaffold generator, a mergeable security gate, and a dependency-free validator. |
| **`showcase/`** | The proof: a premium storefront and five secondary-industry applications, each a separate application with its own database, migrations and row-level-security policies. |

Everything in this repository was produced by running the skill, or by the skill's own
generator. The defects listed in the [v2.0.0 changelog](CHANGELOG.md) were found by
those runs.

---

## Quick start

```bash
git clone https://github.com/zihadmir2008-star/universal-premium-web-architect.git
cp -R universal-premium-web-architect/shopwright ~/.claude/skills/          # or your agent's skills folder
node shopwright/scripts/validate-skill.mjs                                    # verify the package
```

Then just ask for a store in plain language. **Do not say "use the skill"** — the
description is what triggers activation.

```
Build a premium store for hand-made leather bags.
Create a boutique shoe store with size selection and a wishlist.
Add a cart and checkout to my existing Next.js project.
```

---

## What you get

| | |
|---|---|
| **A fixed plan, not a prompt template** | The E-commerce Fast Path: eight stages, each naming the reference to load and the check that closes it, plus a cost budget that says what to skip for an MVP and what to batch into one turn. |
| **A scaffold generator** | `scripts/scaffold.mjs` turns a small JSON brief into the folder layout, environment template, SQL migrations, row-level-security policies, design tokens and test stubs. The agent fills in the brand, the catalogue and the copy instead of generating boilerplate token by token. |
| **Twenty module specifications** | Discovery, brand, information architecture, catalogue, cart and pricing, checkout and orders, payments, inventory and fulfilment, accounts, admin back-office, content, SEO, performance, accessibility, internationalisation, analytics, email, legal, deployment, and the release gate. Each states its scope, data model, routes, UI states, security requirements, acceptance tests and a "do not" list. |
| **A mergeable security gate** | `references/security-quick-gate.md` — the 27 baseline checks plus the e-commerce gaps, each mapped to an OWASP ASVS 5.0.0 chapter, with a severity, an implementation note, a test method and the evidence to record. |
| **A checkable premium bar** | `references/premium-quality-bar.md` turns "premium" into criteria a script or a reviewer can actually check, and marks which criteria are mandatory. |
| **An honest reporting contract** | The completion report has implemented / tested / unverified / missing credentials / known issues / deployment status. A missing test is never reported as a pass. |

---

## How it works

```
 0  Scaffold the skeleton      → a JSON brief becomes a project
 1  Discover and decide        → assumptions written down, tier chosen
 2  Brand and design system    → one token source, used everywhere
 3  Shape the information      → routes, entities, security boundaries
 4  Sell                       → cart, checkout, payments, inventory
 5  Accounts and staff         → server-enforced access control
 6  Surface and trust          → content, SEO, performance, a11y, legal
 7  Ship                       → environments, secrets, CI, rollback
 8  Verify and report          → the security gate, then the QA gate
```

`SKILL.md` is under 250 lines and routes every reference by trigger, so the agent
loads what it needs and nothing else. The full routing map is in
[`docs/architecture.md`](docs/architecture.md).

<img src="docs/media/architecture-diagram.svg" alt="Shopwright architecture diagram: classify, design, build, gate" width="100%"/>

---

## Supported stacks

| Tier | Stack | What is specified | Verification |
|---|---|---|---|
| **Tier 1** | Next.js (current stable) + TypeScript strict + PostgreSQL or Supabase | Project layout, migrations and row-level security, the payment adapter interface, sessions and roles, the test commands | Exercised by this repository's CI: the scaffold generator, the reference storefront's typecheck, lint, unit tests and build |
| **Tier 2** | Laravel, Django, Express, NestJS, Rails, MySQL, MongoDB | The same security, architecture, commerce and QA requirements; only the implementation notes differ | Adapter guides only — **not exercised by CI** |
| **Tier 3** | Anything else | Allowed, but the final report must label it **"untested stack"** and list what was not verified | Nothing is exercised |

Details in [`docs/stacks.md`](docs/stacks.md) and
[`shopwright/references/stack-tiers.md`](shopwright/references/stack-tiers.md).

---

## Tested vs not tested

This table is the point of the project. Everything in the left column was run; the
right column was not, and no document in this repository claims otherwise.

| | Status | Evidence |
|---|---|---|
| Skill package validation | **Run on every push** | `node shopwright/scripts/validate-skill.mjs` — see [docs/validation.md](docs/validation.md) |
| Scaffold generator | **Run** | `node shopwright/scripts/scaffold.mjs` against `templates/brief.example.json`, plus `scripts/test-scaffold.mjs` |
| Reference storefront typecheck, lint, unit tests, build | **Run in CI** | `showcase/reference-store/` — **144 tests**, typecheck and lint clean, 16 routes built |
| Payment adapter in test mode | **Run** | The fake provider drives success, provider failure, duplicate webhook, out-of-order webhook, amount mismatch and a forged signature — `tests/payments.test.ts`, 15 tests |
| Negative security cases | **Run** | Tampered price, negative quantity, coupon replay, two concurrent checkouts on the last item, cross-customer order read, product manager reading orders, reset-token reuse, forged webhook signature — `tests/security-negative.test.ts`, 25 tests |
| Transactional email rendering | **Run** | The templates render and are asserted against a capture transport that opens no socket — `tests/email.test.ts`, 12 tests |
| Automated accessibility audit (axe-core) | **Run** | 8 of the 9 routes of the reference storefront, WCAG 2.0/2.1/2.2 A and AA, 0 violations. `/admin` answers 404 to an anonymous caller, so the audit could not reach it — that is the guard working |
| Back-office authentication guard | **Run** | The generated project refuses an anonymous caller, a signed-in customer, and a staff member without the permission, and admits a staff member who holds it — `tests/admin-guard.test.ts`, 25 tests. The scaffold regression test fails when a back-office file is missing from the registry or does not call the guard |
| Row-level-security policies of the generated schema | **Run against a real PostgreSQL** | `showcase/scenarios/scripts/rls-gate.mjs` applies the generated migrations to a database of its own and asks PostgreSQL's own catalogue which policies carry a `WITH CHECK` clause — 42 of the 42 that permit a write, 20 assertions |
| Security gate against a generated project | **Run** | A generated skeleton was scaffolded and reviewed against the 72 checks — see [docs/security-report-example.md](docs/security-report-example.md) |
| Row-level-security isolation in the showcase | **Run against a real PostgreSQL** | `showcase/footwear-store` — the isolation tests are in that application's suite |
| Secondary-industry scenario applications | **Run in CI** | `showcase/scenarios/` — **91 assertions** across five applications and two shared packages |
| Card payments with a live provider | **Not run** | No live credentials. The adapter, the webhook verification and the idempotency rules are specified and unit-tested; **no real charge was made** |
| Regional payment gateways (bKash, Nagad, SSLCommerz) | **Not run** | Adapter guides written from their published contracts. The server-side verification steps are written down; **nothing was called** |
| Cash on delivery | **Not run** | The order state machine has a `cod` method, but no cash flow was exercised |
| A deployed, live storefront | **Not run** | No deployment credentials in this environment. The runbook is [documented, not executed](docs/deployment.md) |
| A live email send | **Not run** | Templates and the SPF/DKIM/DMARC guidance are specified; **no message was delivered to any inbox** |
| Manual screen-reader pass | **Not run** | No NVDA, JAWS or VoiceOver pass was performed. The automated pass does not replace it |
| A clean-room install of the skill on an empty machine | **Partly run** | The validator ran on a copy of the package; the Fast Path was walked once — see [docs/first-run-report.md](docs/first-run-report.md) |

---

## Install

The package is a folder of Markdown and plain Node scripts. No dependencies, no build
step, no paid service.

| Client | Location |
|---|---|
| Claude Code | `~/.claude/skills/shopwright/` (personal) · `.claude/skills/shopwright/` (project) |
| Cursor | `.cursor/skills/shopwright/` |
| Codex | `~/.codex/skills/shopwright/` |
| Gemini CLI | `~/.gemini/skills/shopwright/` |
| Windsurf / opencode / VS Code Copilot | their equivalent `skills/` folder |
| Clients without skills support | copy `SKILL.md` into your instruction file (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`) and point it at the `references/` folder |

Clients change their paths between versions. Check your agent's current documentation
for the authoritative location, then verify the copy:

```bash
node shopwright/scripts/validate-skill.mjs
```

---

## Repository layout

```
universal-premium-web-architect/
├── shopwright/                 The skill package
│   ├── SKILL.md                Activation, the Fast Path, the cost budget
│   ├── references/modules/     The twenty module specifications
│   ├── references/             The deep references, loaded on demand
│   ├── templates/              Artefacts to fill in, plus the brief contract
│   ├── scripts/                validate-skill.mjs, scaffold.mjs, test-scaffold.mjs
│   └── examples/               Worked outputs, six different briefs
├── showcase/                   Reference and scenario applications
├── tools/                      Repository tooling and the motion source
├── docs/                       Architecture, stacks, security, FAQ, validation
└── .github/                    CI, issue and pull-request templates
```

---

## Documentation

| | |
|---|---|
| [docs/architecture.md](docs/architecture.md) | The routing map and the data flow |
| [docs/how-it-works.md](docs/how-it-works.md) | What the agent does, step by step |
| [docs/stacks.md](docs/stacks.md) | The three tiers and what each one guarantees |
| [docs/security.md](docs/security.md) | The security posture of the skill itself |
| [docs/validation.md](docs/validation.md) | Every number in this README, and where it came from |
| [docs/security-report-example.md](docs/security-report-example.md) | A worked security-gate report against a generated project |
| [docs/accessibility.md](docs/accessibility.md) | The automated accessibility pass, its results and its limits |
| [docs/payment-gateways.md](docs/payment-gateways.md) | Regional gateways and cash on delivery: what to verify, server-side |
| [docs/deployment.md](docs/deployment.md) | Deployment runbook — documented, not executed |
| [docs/first-run-report.md](docs/first-run-report.md) | What happens when the skill is installed clean and run once |
| [docs/faq.md](docs/faq.md) | The questions people actually ask |
| [docs/bn/README.md](docs/bn/README.md) | A Bengali summary |

---

## Roadmap

**One small improvement per day.** The first seven tasks are written out in
[`ROADMAP.md`](ROADMAP.md) — each one small, each one testable, each one with
an acceptance check that says what "done" means. If you pick one up, open a
pull request against it and say which task you are closing.

---

## Contributing, support and security

- [CONTRIBUTING.md](CONTRIBUTING.md) — how to propose a change
- [SUPPORT.md](SUPPORT.md) — where to ask, and what to include
- [SECURITY.md](SECURITY.md) — how to report a vulnerability
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

This project is maintained by one person. Response times are best-effort.

---

## License

MIT — see [LICENSE](LICENSE).
