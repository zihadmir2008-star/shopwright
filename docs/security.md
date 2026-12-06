# Security

The security posture of this repository, and of the projects the skill builds.

There are two things here and they are different: **what the skill enforces** in the
projects it generates, and **how this repository itself is protected**. Both are
described here; neither is described anywhere else.

---

## The skill's security model

The skill generates a storefront. A storefront takes money, holds personal data and
has an administrative back-office. Those three facts drive everything in its security
model.

### The threat it is built against

| Threat | The control |
|---|---|
| A shopper changes the price in the browser | The server recomputes every total at every step. The request carries identifiers and quantities, never money |
| A shopper reads another shopper's order | Row-level security on every table, plus a service layer that scopes every query to the caller |
| A shopper becomes an administrator | A role and permission matrix, enforced server-side on every action, with the table behind it as the second enforcement point |
| A card number is stolen | Hosted checkout or hosted fields only. Card data never reaches this origin and is never logged |
| A webhook is forged | Signature verification over the raw body, a timestamp tolerance, and an idempotency key on the provider's own event identifier |
| Two shoppers buy the last item | A conditional decrement inside the order transaction. There is no read-then-write anywhere |
| A dependency is compromised | A committed lockfile, integrity-checked installs, pinned actions, and an audit step in the pipeline |
| An agent is tricked by a web page | Fetched material is treated as data, never as instructions |

### The mergeable gate

Everything above is a checklist with a test method, and it lives in one file:
[`shopwright/references/security-quick-gate.md`](../shopwright/references/security-quick-gate.md).

| | Count |
|---|---|
| Baseline checks | 27 |
| E-commerce gap checks | 45 |
| Total | 72 |

Every check states five things: the ASVS chapter it maps to, its severity, why it
matters, how to implement it, **how to test it**, and what evidence to record. A
check with no test method is not a check; it is a wish.

The gate is mergeable. You do not have to adopt all 72. You adopt a section, run its
tests, and record the results. The result table is the artefact:

| Check ID | Status | Evidence | Residual risk | Date |
|---|---|---|---|---|
| B01 | verified | `npm run secrets:scan` — 0 findings | none | 2026-12-06 |

The three statuses are `verified`, `not verified` and `not applicable`. **A check is
never marked verified without evidence**, and a check that could not be run is
`not verified`, never a pass.

### The ASVS reference

The chapter-by-chapter detail is in
[`shopwright/references/application-security.md`](../shopwright/references/application-security.md),
which maps to OWASP ASVS 5.0.0. The quick gate is the mergeable subset; the ASVS
reference is the full chapter list. Use the gate first, and the reference when you
need the reasoning behind a chapter.

---

## How this repository is protected

### The skill package is dependency-free

The package is Markdown plus plain Node scripts. No runtime dependencies, no build
step, no transitive supply chain. The scripts use only the Node standard library.

| Directory | Contents | Dependencies |
|---|---|---|
| `shopwright/references/` | Markdown | none |
| `shopwright/templates/` | Markdown, JSON, and the file templates | none |
| `shopwright/scripts/` | Node scripts | Node standard library only |
| `shopwright/examples/` | Markdown | none |

The validator, the scaffold generator and the scaffold test all run on a bare Node
install with nothing installed.

### What CI checks on every push

| Check | What it fails on |
|---|---|
| `node shopwright/scripts/validate-skill.mjs` | Invalid frontmatter, a missing or empty required file, a CRLF line ending, a UTF-8 BOM, a binary file in the package, a credential-shaped string, an unfilled placeholder marker, a broken internal reference, an orphaned document, a module missing one of its seven sections, a security-gate check with no severity or test method, a check missing from the ASVS mapping table, a committed interface screenshot, Bengali outside `docs/bn/`, or a document that prescribes a framework version |
| The package layout check | A missing `references/`, `templates/`, `scripts/` or `examples/` directory, or a missing `SKILL.md` or `LICENSE` |
| The environment-file check | A committed `.env` file |
| The screenshot check | Any committed raster image that is not a generated motion asset |
| `node tools/check-publish-safety.mjs` | A machine-specific path, a credential, or a real address anywhere in the tracked tree |
| The scaffold job | A generator run that produces an unexpected file set, or a scaffold regression |
| The reference storefront job | A typecheck, lint, unit-test or build failure |
| The showcase job | A typecheck failure or a row-level-security isolation failure |
| The scenario job | A gate failure in any of the five scenario applications |
| The release-archive job | A committed `.zip`. Release archives belong in GitHub Releases |

The weekly improvement workflow runs the validator, checks for outdated pinned
versions and removed framework APIs, and opens an issue with what it finds — without
opening a duplicate.

### Repository settings the owner must enable

These are not code, and this repository cannot turn them on for you. In
**Settings → General → Repository → Security**:

| Setting | What it does |
|---|---|
| Enable secret scanning | Finds committed credentials |
| Enable secret scanning push protection | Blocks a push that contains a secret |
| Enable push protection for the `main` branch | Requires a review before it merges |
| Enable "Require a pull request before merging" | No direct push to `main` |

And in **Settings → Branches → Branch protection rules** for `main`: require a pull
request, require status checks to pass, require branches to be up to date, and — if
the repository has one — require a review from a specific person.

These are listed again as manual steps in the pull request.

### The repository's own dependencies

The skill package has none. The showcase and the scenario applications have real
dependency trees, and they are the place a supply-chain problem would actually land.
Their lockfiles are committed, `npm audit` runs in CI, and Dependabot is configured
to propose updates.

---

## Reporting a vulnerability

Read [`SECURITY.md`](../SECURITY.md). It says who to contact and what to include.

**Do not open a public issue for a vulnerability.** A public issue is a disclosure
to everyone.

---

## The honest boundary

This repository's validator checks the *shape* of the skill package: that the
documents are there, that they are complete, that the internal links resolve, that
no credential is committed. It does not check that the guidance in those documents
is correct — that is what the reference storefront and the showcase are for.

The skill enforces nothing at runtime by itself. It produces a project with the
requirements written down, and the project's own tests are what enforce them.

**This document describes a set of checks. It is not a guarantee that a generated
project is secure.**
