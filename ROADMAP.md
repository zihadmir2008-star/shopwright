# Roadmap

Small, shippable improvements — one per day, roughly. Each one is a single pull
request with a reviewable diff.

**How to use this list.** Pick the top item that is not started, open a branch,
make the change, run the gates, and open a pull request. Mark the item as done in
this file as part of the same pull request. When the list empties, write more.

Nothing here is promised, dated or scheduled. The list is a queue, not a plan.

## The queue

| # | Item | Why it matters | Effort | Status |
|---|---|---|---|---|
| 1 | Add a second Tier 1 payment adapter | One provider proves the adapter interface. A second proves it is an interface and not a hard-coded integration | Medium | Not started |
| 2 | Add a bundle-size budget test | The performance module states a JavaScript budget, and nothing currently fails when it is exceeded | Small | Not started |
| 3 | Add a migration for the optional Bengali locale | The internationalisation module specifies the fallback and the `hreflang` set, but no locale column exists in the generated schema | Medium | Not started |
| 4 | Write a WebAuthn passkey guide | Passwordless sign-in is the obvious next step after the session model is solid | Medium | Not started |
| 5 | Speed up the validator | It walks the whole package and re-reads files. It is fast enough, but it could be half as slow | Small | Not started |
| 6 | Add fixture-based pricing tests | The pricing module has rules; fixtures would let a shop add its own cases without touching the service | Medium | Not started |
| 7 | Draw the role matrix as a diagram | The matrix is a table in prose. A diagram would make the "a product manager cannot read an order" rule obvious at a glance | Small | Not started |
| 8 | Add a lint rule against `dangerouslySetInnerHTML` | The catalogue module says sanitise on write and encode on render. A lint rule makes it mechanical | Small | Not started |
| 9 | Add a checkout smoke test to the reference storefront | The reference storefront proves the generator works; a browser-level checkout proves the whole path | Medium | Not started |
| 10 | Add a font subsetting step to the image pipeline | The performance module says two families, two weights each, subset to what is used | Small | Not started |
| 11 | Add a `prepublishOnly` check to the package | A release should refuse to publish if the validator fails | Small | Not started |
| 12 | Document the row-level-security role matrix as a runnable script | The showcase proves the policies; a script that prints the effective matrix would make a review faster | Medium | Not started |
| 13 | Add a second reference brief | One brief proves the generator handles one shape. A second, very different brief proves it is not hard-coded to one | Small | Not started |
| 14 | Add a rate-limit reference implementation | The security gate requires rate limits, and the modules specify them, but nothing ships a reference limiter | Medium | Not started |
| 15 | Teach the generator to emit a `sitemap.xml` route | The SEO module requires a generated sitemap, and the reference storefront does not have one | Small | Not started |
| 16 | Add a refund flow to the reference storefront | The order state machine has `refunded`, and the showcase covers shipping. The refund path is unproven | Medium | Not started |
| 17 | Add a consent banner to the reference storefront | The analytics module specifies the default of no measurement and the banner, and the showcase does not implement it | Medium | Not started |
| 18 | Add a CSV export for the order table | An order manager needs it, and the back-office module should demonstrate it | Medium | Not started |
| 19 | Publish the reference storefront to a live demo | The package says a one-command local run instead, because a demo is a permanent maintenance obligation | Small | Not started |
| 20 | Add a second weekly check for outdated framework APIs | The weekly workflow checks the validator; a second job could check the framework's own changelogs | Small | Not started |

## Rules for adding to this list

1. One item is one pull request. If an item needs two pull requests, it is two items.
2. An item must be verifiable. If you cannot describe the check that proves it
   worked, it is not an item yet.
3. An item must not change the skill's rules without a discussion. The quick gate,
   the money rules and the permission model are the product. A change to one of them
   is a proposal, not a task.
4. Mark the status in this file, in the same pull request as the change.
