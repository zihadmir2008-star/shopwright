# Compatibility

## The skill package itself

| Requirement | Version | Why |
|---|---|---|
| Node.js | 18+ | The validator uses `node:` built-ins and `Object.hasOwn` (Node 16.9+) |
| Dependencies | **none** | The package must run anywhere the agent runs, with no install step |
| Operating system | any | The validator only reads and writes text files |

The skill is plain Markdown. It works with any agent that supports the Agent
Skills format, and the `references/` folder reads usefully on its own.

## The showcase application

| Component | Version used | Notes |
|---|---|---|
| Node.js | 24.x | 20+ also works |
| Next.js | 16.4 | App Router, Turbopack |
| React | 19.3 | Server Components by default |
| TypeScript | 5.x | `strict: true` |
| Tailwind CSS | 4.3 | `@theme` tokens, `@utility` |
| PostgreSQL | 19 | 14+ works; `citext` and `gen_random_uuid()` are required |
| `pg` | 8.x | The only runtime dependency of the app |
| `zod` | 4.x | Validation at every boundary |
| Vitest | 5.x | Unit and integration tests |
| Playwright | latest | E2E tests and screenshot capture |

### What is deliberately not pinned

The skill never names a specific framework version in prose. It says
*"latest stable — verify with `npm view next version`"*. The **project**
pins resolved versions in its lockfile, so a build is reproducible, but the
**skill** does not go stale.

The validator enforces this: `api:obsolete` fails the package if a removed
framework API reappears (`next lint`, removed in Next.js 16).

---

## Optional external tools

Both are **optional**. The skill works without them and records the same
evidence either way.

| Tool | What it adds | If it is not installed |
|---|---|---|
| REA (`rea-agents`) | Script, network and evidence capture from a target site | Use the browser and record the same fields manually |
| Craft Anything (`craft-anything-cli`) | Automated study → build → check → ready loop, page capture at three widths | Use Playwright for capture and comparison |

Neither was executed for this release — see the acceptance report for exactly
what was and was not run.

---

## Services the showcase expects

| Service | Required | If unavailable |
|---|---|---|
| PostgreSQL 14+ | yes | The app cannot run; there is no in-memory substitute |
| Supabase | **no** | The schema and RLS policies are plain PostgreSQL and run on any instance; `references/runtime-fallbacks.md` explains the swap |
| A payment provider | **no** | A clearly labelled test adapter records a real paid order without moving money |
| An email provider | **no** | Order confirmations are shown in the browser |
| Docker | **no** | `npm run db:start` runs an embedded PostgreSQL with no container runtime |

---

## Browser support

The storefront targets current Chromium, Firefox and Safari. It uses
`next/image`, CSS custom properties, `:focus-visible`, `prefers-reduced-motion`
and `aspect-ratio` — all baseline in every current browser. The admin is
desktop-first and remains usable down to 390 px.

The E2E suite and the screenshot capture run against Chromium only, because
that is what is installed in the environment the release was built in.

---

## Platform notes

- **Windows.** Everything was built and verified on Windows 11 with PowerShell.
  The embedded PostgreSQL ships a Windows x64 binary and needs no container
  runtime.
- **Line endings.** The package must use LF. The validator fails on CRLF and
  on a UTF-8 BOM.
- **Paths.** The validator resolves paths with `path.posix`, so links are
  checked the same way on every platform.
