# Pull request

## What this changes

<!-- One paragraph. What is different after this pull request merges? -->

## How it was verified

<!-- Paste the real output. A table of command and result is fine. -->

| Command | Result |
|---|---|
| `node shopwright/scripts/validate-skill.mjs` | |
| `node shopwright/scripts/test-scaffold.mjs` | |
| `npm run typecheck` | |
| `npm run lint` | |
| `npm test` | |
| `npm run build` | |

## What was **not** verified

<!-- Required. Do not delete this section. -->

<!--
List every check that could not be run, and why. "Not applicable" is a valid
answer for a check that does not apply — an empty list is not, because
something is always unverified. A missing test is not a pass.
-->

- _Nothing was skipped._ — *(replace this line with the real list)*

## Checklist

- [ ] `node shopwright/scripts/validate-skill.mjs` passes
- [ ] `node shopwright/scripts/test-scaffold.mjs` passes
- [ ] The changed project's typecheck, lint, tests and build pass, or the ones that do not apply are named above
- [ ] No credential, token, private key or personal data is in the diff
- [ ] No screenshot or other raster image of a user interface is in the diff, except a generated motion asset
- [ ] No Bengali appears outside `docs/bn/`
- [ ] No document prescribes a framework version — resolve it with `npm view <package> version` instead
- [ ] No unfilled placeholder marker is in the diff
- [ ] The completion report, if one was produced, states what was not verified
- [ ] `ROADMAP.md` is updated if this closes a queued item

## Notes for the reviewer

<!--
Anything a reviewer could not infer from the diff: a decision you made, a
trade-off you rejected, or a part of the change you are unsure about. Saying
"I am not sure about this" is more useful than a confident wrong answer.
-->
