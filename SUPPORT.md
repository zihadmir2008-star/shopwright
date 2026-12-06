# Support

## Where to ask

| I want to… | Go to |
|---|---|
| Report a bug | [Open an issue](https://github.com/zihadmir2008-star/universal-premium-web-architect/issues/new/choose) using the bug template |
| Ask a question | [Open a discussion](https://github.com/zihadmir2008-star/universal-premium-web-architect/discussions) |
| Propose a change | [Open a pull request](https://github.com/zihadmir2008-star/universal-premium-web-architect/pulls) — read [`CONTRIBUTING.md`](CONTRIBUTING.md) first |
| Report a vulnerability | **Do not open a public issue.** Read [`SECURITY.md`](SECURITY.md) |
| Ask whether something is supported | [`docs/faq.md`](docs/faq.md) first — the answer is probably there |

## What to include in a bug report

The template asks for these, and they are the difference between a report that can be
acted on and one that has to be re-asked:

1. **The command you ran**, copied exactly, not retyped.
2. **The whole output**, including the lines that look irrelevant.
3. **The version** — the skill package version, the Node version, and the stack.
4. **What you expected** and **what happened instead**.
5. **The brief**, if the problem happened during a build. `docs/project-brief.md`
   from the generated project is usually the fastest way to reproduce it.

If the problem is a security check that failed, paste the check ID and the output.
The security gate prints the failing check ID, and that ID maps to a row in
[`shopwright/references/security-quick-gate.md`](shopwright/references/security-quick-gate.md).

## Response times

This project is maintained by one person, in their own time.

**There is no promised response time, and there is no support SLA.** Issues are
worked in the order they arrive, with a bias toward the ones that block somebody.
If something is urgent for you, say so in the issue — that context genuinely changes
the order.

Feature requests are welcome and not every one will be implemented. The
[`ROADMAP.md`](ROADMAP.md) file is the queue of what is planned. If something you
want is not on it, open an issue explaining the need; that is how it gets on it.

## Before you open an issue

1. **Check the FAQ.** [`docs/faq.md`](docs/faq.md) covers the common questions.
2. **Check the validator.** If the skill package itself misbehaves, run
   `node shopwright/scripts/validate-skill.mjs` and paste the output.
3. **Check the version.** A behaviour that changed between versions may already be
   documented in [`CHANGELOG.md`](CHANGELOG.md).
4. **Search.** The issue tracker may already have it.

## What is supported, and what is not

| | |
|---|---|
| **The skill package** — the `shopwright/` folder, the validator, the scaffold generator | Supported. Bugs in these get fixed |
| **The reference storefront** — `showcase/reference-store/` | Supported as a demonstration. It is generated output; a bug there is usually a bug in the generator, and that is fixed |
| **The showcase and the scenario applications** | Supported as evidence. They are large applications kept working by one person, and they are not a product |
| **The projects the skill generates for you** | Yours. The skill hands you requirements, tests and a report. What you do with them is yours |
| **Hosting, payment accounts and email providers** | Not supported. Those are third-party services. The skill prepares the configuration and tells you what to do |
