# Contributing

Thanks for improving **universal-premium-web-architect**.

## What this project is

Two things live here:

1. **`universal-premium-web-architect/`** — the skill package itself. It is
   self-contained, dependency-free, and must stay that way.
2. **`showcase/footwear-store/`** — the reference implementation that proved the
   skill works. It is an *example*, not a framework.

## Ground rules

1. **The skill package has no runtime dependencies.** `scripts/validate-skill.mjs`
   must run on a bare Node.js 18+ install with nothing installed. Do not add a
   dependency to `scripts/` or to the package root.
2. **Every change to the skill must be justified by something that went wrong.**
   If you cannot point at a failure the change prevents, it does not belong in a
   release.
3. **Never hardcode a framework version.** Write "latest stable — verify with
   `npm view <pkg> version`" instead. A pinned version in a skill is a bug.
4. **One vocabulary.** A table, a concept or a permission has exactly one name
   across the whole package. The canonical table names are listed in
   `references/database-design.md` §1.0.
5. **Documentation is executable.** A command in a reference document must be
   something the reader can actually paste and run.

## Before you open a pull request

```bash
# 1. the package must validate
node scripts/validate-skill.mjs

# 2. the showcase must typecheck and pass its tests
cd showcase/footwear-store
npm ci

# npm 11 blocks dependency install scripts. The RLS tests need the embedded
# PostgreSQL, whose postinstall creates the shared-library symlinks on Linux
# and macOS - it is a no-op on Windows, so this step is what makes the suite
# runnable on a non-Windows machine.
node ../../tools/run-postinstalls.mjs .

npm run db:start &      # the tests need a database
npm run db:migrate
npm run db:seed
npm run typecheck
npm test
```

Both must exit `0`. The validator exits non-zero on any failure — that is the
point of it.

## Adding a reference document

1. Put it in `references/`.
2. Route it from `SKILL.md` — the validator fails on an unrouted document
   (`refs:orphans`). A reference nobody is told to read is dead weight.
3. Link it from the step that uses it, not just from the file list.
4. Run the validator. `refs:integrity` checks that every internal path and
   every `#anchor` resolves.

## Changing the showcase

The showcase is deliberately opinionated — it is the evidence that the skill
produces something real. Keep it working:

- `npm run db:start` starts a local PostgreSQL; `npm run db:migrate` applies
  the schema; `npm run db:seed` loads the catalogue.
- The database is the security boundary. A change that makes a route work by
  reading a row the role cannot read is a regression, even if the page renders.
- `tests/rls.test.ts` proves isolation. `tests/e2e/smoke.mjs` proves the
  journeys and the authorization boundaries. Keep both green.

## Style

- Plain English. Short sentences. No marketing voice in a reference document.
- Code blocks must be copy-pasteable and complete enough to run.
- Markdown: LF line endings, no trailing whitespace, UTF-8 without BOM.
- Tables are pipe tables. Keep columns readable at 100 characters.

## Reporting a security issue

Do **not** open a public issue. See [SECURITY.md](SECURITY.md).

## Releasing

Maintainers only. Version the package, update `CHANGELOG.md`, bump
`metadata.version` in `SKILL.md`, run the validator on the extracted archive,
then tag and publish. The v1.1.0 release is the reference for the process.
