# Module 20 — QA and the release gate

This module decides whether the build is finished. It is a gate, not a suggestion:
every check either passes with evidence or the build is not done.

## Scope

**In scope.** The gate sequence, the pass criteria for each step, the authorisation
test matrix, the multi-viewport review, and the completion report.

**Out of scope.** Writing the tests themselves — module 04 through module 19 say
which tests to write. This module says what must pass.

**The rule that governs the whole module.** A missing test is not a pass. A skipped
check is not a pass. A check that could not run is reported as **not verified**, with
the reason.

## The gate sequence

Run in this order. Each step depends on the one before it.

| # | Gate | Command | Passes when |
|---|---|---|---|
| 1 | Typecheck | `npm run typecheck` | Zero errors. Strict mode, no suppression |
| 2 | Lint | `npm run lint` | Zero errors and zero warnings |
| 3 | Unit tests | `npm test` | Every test passes. No skipped test in a release |
| 4 | Integration tests | `npm run test:integration` | The database tests pass against a real database, not a substitute |
| 5 | Authorisation tests | `npm run test:authz` | Every role-permission pair behaves as the matrix says |
| 6 | End-to-end | `npm run test:e2e` | The journeys complete, with zero console errors and zero failed requests |
| 7 | Build | `npm run build` | The production build succeeds |
| 8 | Accessibility | `npm run test:a11y` | No critical or serious violations, plus the manual pass in module 14 |
| 9 | Performance | `npm run test:perf` | The budgets in module 13 are met |
| 10 | Responsive review | Manual, with screenshots | No overflow, nothing hidden, at six widths |
| 11 | Security gate | `node scripts/security-gate.mjs` or the checklist | Every check has a status and an evidence reference |

**Fix what fails, then re-run from the top.** A fix that breaks an earlier gate
means the earlier gate did not really pass.

## Data model

The evidence a run produces:

| Artefact | Contents |
|---|---|
| The gate log | The real output of every command, with the exit status |
| The authorisation matrix result | One row per role-permission pair: allowed or refused |
| The accessibility report | The scan result plus the manual findings |
| The performance measurements | LCP, INP and CLS per route, against the budget |
| The viewport review | What was looked at, at each of the six widths |
| The completion report | The summary of all of the above |

## Routes

None. The gate is a process, not a page.

## UI states

| State | Behaviour |
|---|---|
| A gate fails | The build stops. The failure is fixed, not suppressed |
| A gate cannot run | The report says "not verified" and why. It does not record a pass |
| A test is skipped | The report says so, with the reason. A skipped test is not a green gate |
| A journey times out | The report names the journey and the step it stopped at |
| The console has an error | The end-to-end gate fails. A page that logs an error in production is not ready |
| A request fails | The same. A 404 on a linked asset is a failure |
| An accessibility violation is critical | The gate fails. It is not deferred to a later release |

## Security requirements

- **The authorisation test matrix is a release requirement.** For every role and
  every permission in the matrix, the test asserts the outcome. A permission with no
  test is an untested permission.
- **Row-level security is tested with real roles.** The test assumes the customer
  role and the staff role inside a transaction and reads back what each may see. A
  policy that was only read, never exercised, is not verified.
- **No test reads a secret from the repository.** Credentials come from the
  environment.
- **The payment test uses a test-mode provider.** A live charge is never part of an
  automated gate.
- **A security check is never marked passed without evidence.** The evidence is a
  command output, a file reference or a recorded observation.
- **Dependency scanning runs in the pipeline**, and a known critical advisory fails
  the build.
- **The secret scan covers the whole tree**, including the workflow files.

## Acceptance tests

The gate itself is the acceptance test. In addition:

1. Every command in the table above has been run, and its real output is in the
   completion report.
2. Every command that could not run is listed as **not verified**, with the reason.
3. The authorisation matrix has a row per role-permission pair, and every row
   passes.
4. The end-to-end run covers: browse, filter, view a product, add to cart, check
   out, pay in test mode, receive the confirmation, and sign in as a customer and as
   staff.
5. The end-to-end run reports zero console errors and zero failed requests.
6. The six widths — 360, 390, 768, 1024, 1440 and 1920 — were reviewed, with no
   overflow and nothing hidden behind a fixed element.
7. The security report has a row for every check in the quick gate, with a status of
   `verified`, `not verified` or `not applicable`, the evidence, and the residual
   risk.
8. The completion report ends with the sentence: "This report is a review, not a
   guarantee of security."
9. No placeholder string, no `TODO` marker and no seeded demo account exists in the
   shipped build.
10. The report states the deployment status plainly: deployed and verified, or
    prepared with the manual steps listed.

## The completion report

```markdown
# Completion report

## What was implemented
## What was tested — command, output, result
## What was not verified — and why
## Credentials still required
## Known issues
## Deployment status
## Remaining manual steps
```

The report ends with:

> This report is a review, not a guarantee of security.

## Do not

- Do not claim a gate passed without running it.
- Do not present a skipped check as a pass.
- Do not report a successful external delivery without an actual test.
- Do not report the database as verified until the tests actually execute.
- Do not leave a `TODO` marker in shipped code.
- Do not ship a seeded demo account into production; the code must refuse it.
- Do not hide a known issue because it is small.
- Do not end the report without the review-not-guarantee sentence.
