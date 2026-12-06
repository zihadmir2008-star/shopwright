# Shopwright v2.0.0

**The repository is overhauled from a broad catalogue of documents into one
e-commerce-first, mergeable plan** with a scaffold generator, a security gate, a
reference implementation that proves it, and a verification record that says
plainly what was and was not checked.

## What changed

### The skill is a fast path, not a catalogue

`SKILL.md` is now **248 lines** and runs eight ordered stages — scaffold,
discover, design, shape, sell, accounts and staff, surface and trust, ship,
verify — each naming the reference to load and the check that closes it, plus a
cost budget that says what to skip for an MVP. Twenty module specifications
(`references/modules/01…20`) each carry their scope, data model, routes, UI
states, security requirements, acceptance tests and a "do not" list.

### A scaffold generator

`scripts/scaffold.mjs` turns a small JSON brief into a project skeleton: the
folder layout, the environment template, the SQL migrations, the row-level
security policies, the design tokens and the test stubs. Dependency-free, and
the brief is validated against `templates/brief.schema.json` before anything is
written.

### A mergeable security gate

`references/security-quick-gate.md` — 27 baseline checks plus 45 e-commerce gap
checks, each mapped to an OWASP ASVS 5.0.0 chapter, each with a severity, a
test method and the evidence to record. The validator fails if a check is
missing one of those.

### The gaps of v1.1.0, closed

- **A test-mode payment adapter.** A deterministic fake provider that can be
  driven into a success, a provider failure, a duplicate webhook, an
  out-of-order webhook and an amount mismatch, plus a live provider that
  refuses to run without credentials. Fifteen tests.
- **Twenty-five negative security tests** — tampered price, negative quantity,
  coupon replay, two concurrent checkouts on the last item, cross-customer
  order read, a product manager reading orders, reset-token reuse, a forged
  webhook signature.
- **Transactional email with a capture transport.** The templates render and are
  asserted without opening a socket.
- **An automated accessibility audit** — axe-core over eleven routes, with a
  self-check that proves the harness can fail.
- **A deployment runbook** — Vercel and managed PostgreSQL, environment
  separation, secrets, backups, restore drills and rollback. Documented, not
  executed.
- **A social preview image**, generated from code.
- **A link checker**, wired into CI, which found eight broken links.

### The motion explainer, legible at last

The GIF was re-rendered natively at **960×540 and 20 fps** (was 320×180 and
6.25 fps), opens on the title card, and is **1.32 MB** — smaller than the old
one while being three times the width and three times the frame rate. The
renderer now measures the luminance of every GIF it writes and fails if a frame
is near black.

### The scenario suite, actually fixed

`npm --prefix showcase/scenarios run test --workspaces` exited 1 because the two
shared packages had no `test` script. Both now have real tests, and the command
completes three times in a row.

### The defects found by running it

- The generator rejected a brief written with a UTF-8 byte order mark — what
  PowerShell writes — with an error that meant nothing to the person who wrote
  it. **Fixed.**
- `sequenceIds` never incremented, so every generated id was identical.
  **Fixed.**
- The generated admin surface has no authentication guard, and 3 of its 60
  row-level-security policies carry no `WITH CHECK` clause. **Recorded as
  blockers in `ROADMAP.md`.**

## The numbers

| | |
|---|---|
| Skill package validator | **120 passed, 0 warnings, 0 failures** |
| Scaffold regression test | **62 passed, 0 failures** |
| Reference storefront | **108 tests passed**, typecheck and lint clean, 14 routes built |
| Scenario applications | **91 assertions** across five applications and two shared packages |
| Accessibility audit | **11 routes, 0 violations**, self-check passed |
| Security gate, on a generated project | 24 verified, 36 not verified, 12 not applicable |
| Combined scenario command | **3 consecutive clean runs** |

## What was not verified

A live payment, a live email, a live regional gateway, a deployed storefront, a
manual screen-reader pass, and a manual penetration test. Each is named in
[`docs/validation.md`](docs/validation.md) with the reason.

This report is a review, not a guarantee of security.
