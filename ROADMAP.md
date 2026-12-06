# Roadmap

Small, shippable improvements — one per day, roughly. Each one is a single pull
request with a reviewable diff.

**How to use this list.** Pick the top item that is not started, open a branch,
make the change, run the gates, and open a pull request. Mark the item as done in
this file as part of the same pull request. When the list empties, write more.

Nothing here is promised, dated or scheduled. The list is a queue, not a plan.

## The first seven

These are the seven that come first, in order. Each one is small enough to land
in a day, and each one says what "done" means — so a pull request can be
reviewed without asking the author what they meant.

| Day | Item | Why it matters | Acceptance check | Effort |
|---|---|---|---|---|
| 1 | Add a second Tier 1 payment adapter | One provider proves the adapter interface. A second proves it is an interface and not a hard-coded integration | A second `PaymentProvider` implementation passes the same `tests/payments.test.ts` suite with no change to the suite itself, and the suite still fails if the shared service is broken | Medium |
| 2 | Add a bundle-size budget test | The performance module states a JavaScript budget, and nothing currently fails when it is exceeded | `npm run build` fails with a named budget when the route bundle exceeds the documented limit, and passes today | Small |
| 3 | Add a migration for the optional Bengali locale | The internationalisation module specifies the fallback and the `hreflang` set, but no locale column exists in the generated schema | The generator emits the locale column when the brief asks for it and omits it when the brief does not, and the scaffold regression test covers both | Medium |
| 4 | Draw the role matrix as a diagram | The matrix is a table in prose. A diagram would make the "a product manager cannot read an order" rule obvious at a glance | A generated SVG in `docs/media/` shows every role against every permission, and a validator check fails when a role changes without the diagram being regenerated | Small |
| 5 | Add fixture-based pricing tests | The pricing module has rules; fixtures would let a shop add its own cases without touching the service | A fixtures directory drives the pricing suite, and adding one fixture file adds one test case with no code change | Medium |
| 6 | Speed up the validator | It walks the whole package and re-reads files. It is fast enough, but it could be half as slow | The validator's own run time is measured before and after, and the new number is printed by the validator itself so the improvement cannot be claimed without a measurement | Small |
| 7 | Add a second reference brief | One brief proves the generator handles one shape. A second, very different brief proves it is not hard-coded to one | The scaffold regression test runs the generator against both briefs and asserts the same invariants hold for both | Small |

## The rest of the queue

| # | Item | Why it matters | Acceptance check | Effort |
|---|---|---|---|---|
| 8 | Add a lint rule against `dangerouslySetInnerHTML` | The catalogue module says sanitise on write and encode on render. A lint rule makes it mechanical | The lint run fails on a file containing the pattern, and the reference storefront passes | Small |
| 9 | Add a checkout smoke test to the reference storefront | The reference storefront proves the generator works; a browser-level checkout proves the whole path | A browser-driven test takes a pair from the cart to a confirmation, and fails if the order number is missing | Medium |
| 10 | Add a font subsetting step to the image pipeline | The performance module says two families, two weights each, subset to what is used | The pipeline emits a subset file, and the test compares its byte size against the unsliced font | Small |
| 11 | Add a `prepublishOnly` check to the package | A release should refuse to publish if the validator fails | Running the publish script with a broken package refuses to publish and says why | Small |
| 12 | Document the row-level-security role matrix as a runnable script | The showcase proves the policies; a script that prints the effective matrix would make a review faster | The script prints the effective privileges of every role against a live database, and the output matches the documented matrix | Medium |
| 13 | Add a rate-limit reference implementation | The security gate requires rate limits, and the modules specify them, but nothing ships a reference limiter | The reference limiter passes its own tests, including the "exactly the limit, then refuse" case | Medium |
| 14 | Teach the generator to emit a `sitemap.xml` route | The SEO module requires a generated sitemap, and the reference storefront does not have one | The generated project contains a sitemap route that lists every public route, and a test asserts the count | Small |
| 15 | Add a refund flow to the reference storefront | The order state machine has `refunded`, and the showcase covers shipping. The refund path is unproven | A test drives a captured payment to a refund and asserts the order state and the refunded amount | Medium |
| 16 | Add a consent banner to the reference storefront | The analytics module specifies the default of no measurement and the banner, and the showcase does not implement it | With no consent, the test asserts that no analytics request is made | Medium |
| 17 | Add a CSV export for the order table | An order manager needs it, and the back-office module should demonstrate it | The export produces a CSV whose header and row count match the order table | Medium |
| 18 | Write a WebAuthn passkey guide | Passwordless sign-in is the obvious next step after the session model is solid | The guide names the library, the ceremony steps and the fallback, and the skill validator accepts the new reference | Medium |
| 19 | Publish the reference storefront to a live demo | The package says a one-command local run instead, because a demo is a permanent maintenance obligation | A public URL serves the storefront and passes the same automated accessibility audit as the local run | Small |
| 20 | Add a second weekly check for outdated framework APIs | The weekly workflow checks the validator; a second job could check the framework's own changelogs | The weekly workflow opens at most one issue, and never a duplicate, and says where the finding came from | Small |

## Blockers found by the first run

These came out of installing the skill on an empty machine and running it for
real. The full record is in [`docs/first-run-report.md`](docs/first-run-report.md).
Four of them are fixed; the rest are open and are listed here so that they are
not lost.

| # | Blocker | Severity | Acceptance check | Status |
|---|---|---|---|---|
| B1 | The generator rejected a brief written with a UTF-8 byte order mark | Medium | A brief written by `Set-Content -Encoding UTF8` scaffolds without error, and the scaffold regression test covers a BOM-prefixed brief | **Fixed** — `scripts/scaffold.mjs` strips a leading BOM |
| B2 | The generated admin surface has no authentication guard | Critical | A request to `/admin` without a session is refused, and the refusal is covered by a test | **Fixed** — `src/lib/admin/guard.ts` denies by default, `src/app/admin/layout.tsx` is the one door, and `tests/admin-guard.test.ts` covers the anonymous, customer, staff-without and staff-with cases |
| B3 | Thirty-three write policies across sixty row-level-security policies state no `WITH CHECK` clause, and six customer write policies were never emitted | High | Every policy that permits a write carries a `WITH CHECK` that mirrors its `USING` clause, and the scaffold regression test asserts the count | **Fixed** — the generator emits 66 policies, 42 of which permit a write and all 42 state a `WITH CHECK`; `showcase/scenarios/scripts/rls-gate.mjs` proves it against a real PostgreSQL |
| B4 | The application template ships a `SUPABASE_SERVICE_ROLE_KEY` variable | Medium | The generated `.env.example` contains no service-role key, and the migration job's template holds it instead | Not started |
| B5 | The security gate cannot be worked to "verified" against a skeleton | Medium | The gate distinguishes "needs a running application" from "needs a credential", so the two are reported separately | Not started |
| B6 | The repository-wide validator checks need a checkout | Low | The validator says which repository-wide checks it skipped and why, which it already does | **Done** — reported by `repo:skip` |
| B7 | An anonymous cart was readable and writable by any caller | High | A browser session reads and writes only the cart that carries its own session key | **Fixed** — the cart policies bind the anonymous case to `app.cart_session_key`; the gate fails against the pre-fix migration |
| B8 | The cart endpoint derived its redirect origin from the request's Host header | Low | The redirect location is a path, so a forged Host cannot move the shopper off-site | **Fixed** — the cart endpoint answers with a relative `location` |
| B9 | A cart line could hold more than the per-line maximum | Medium | A cookie written by hand cannot carry a quantity the server will price | **Fixed** — `MAX_LINE_QUANTITY` is enforced when a line is added, set, merged and read back from the cookie; five tests cover it |
| B10 | The checkout action derives a fresh idempotency key on every call | Medium | Two submissions of the same attempt carry the same key, and the second is refused | Not started — the key has to come from a value that is stored, and the generated project stores nothing yet |
| B11 | The cart cookie is not signed | Medium | The cookie cannot be edited by the browser without the server noticing | Not started — the reference implementation signs the session cookie, and the cart cookie should use the same shape |
| B12 | The shipped checkout path performs no stock check | Medium | A shopper cannot order a quantity that is not on hand | Not started — the reserve-and-rollback logic exists in `src/lib/checkout.ts` but is not on the request path |
| B13 | The checkout and cart endpoints have no rate limit | Medium | A single client cannot create an unbounded number of orders or cart lines | Not started — a limiter exists in the scenario workspace but not in the skill |
| B14 | An expired or inactive coupon still consumes its redemption slot | Medium | A coupon that was refused for being expired does not spend its single use | Not started — the reference storefront's in-memory coupon store re-checks only the redemption cap |
| B15 | The reference storefront's checkout accepts an unbounded quantity and line count | Low | The quantity and the line count are capped the way the cart schema caps them | Not started |

---

## Rules for adding to this list

1. One item is one pull request. If an item needs two pull requests, it is two items.
2. An item must be verifiable. If you cannot describe the check that proves it
   worked, it is not an item yet.
3. An item must not change the skill's rules without a discussion. The quick gate,
   the money rules and the permission model are the product. A change to one of them
   is a proposal, not a task.
4. Mark the status in this file, in the same pull request as the change.
