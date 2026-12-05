# Installation

## As an Agent Skill

The package is a folder of Markdown plus one Node script. Copy it into your
agent's skills directory.

| Client | Location |
|---|---|
| Claude Code | `~/.claude/skills/universal-premium-web-architect/` |
| Cursor | `~/.cursor/skills/universal-premium-web-architect/` |
| Codex | `~/.codex/skills/universal-premium-web-architect/` |
| Windsurf | `~/.codeium/windsurf/skills/universal-premium-web-architect/` |
| opencode | `~/.config/opencode/skill/universal-premium-web-architect/` |
| Gemini CLI | `~/.gemini/skills/universal-premium-web-architect/` |

Copy the folder, not its contents — the folder name must match the `name` field
in `SKILL.md` frontmatter, and the validator checks it:

```bash
cp -r universal-premium-web-architect ~/.claude/skills/
```

### Verify

```bash
cd universal-premium-web-architect
node scripts/validate-skill.mjs
```

```
65 passed  0 warning(s)  0 failure(s)
Skill package is valid.
```

The validator needs **Node.js 18 or newer** and nothing else — no `npm install`
in the package directory, no dependencies at all.

### Triggering it

The skill activates on a plain request; you do not have to name it:

> "Build a premium shoe-selling website."
> "Create an online shop for handmade candles."
> "Build a modern multi-vendor marketplace."
> "Recreate this website with my own brand: https://example.com"

If your agent supports explicit invocation, `/universal-premium-web-architect`
also works.

---

## Running the showcase

```bash
cd showcase/footwear-store
npm ci

# npm 11 blocks dependency install scripts, and the embedded PostgreSQL needs
# the one it ships. On Linux and macOS it creates the shared-library symlinks
# that initdb and postgres load; on Windows it is a no-op, so the breakage
# only ever shows up on a non-Windows machine.
node ../../tools/run-postinstalls.mjs .
```

### The database

The showcase uses PostgreSQL. There are three ways to get one.

**A. Local, no Docker (what the release was built with).**

```bash
npm run db:start      # embedded PostgreSQL 19, no container runtime needed
```

`embedded-postgres` ships prebuilt binaries for macOS, Linux and Windows x64.
The data directory is `.pgdata/` and is git-ignored.

**B. Docker.**

```bash
docker run -d --name cairn-pg -p 55432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_USER=postgres \
  -e POSTGRES_DB=footwear postgres:19
```

Then set `MIGRATION_DATABASE_URL` and `DATABASE_URL` to point at it.

**C. An existing PostgreSQL.** Set both variables and skip `db:start`:

```bash
export MIGRATION_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/footwear"
export DATABASE_URL="postgresql://app_runtime:local_dev_only@127.0.0.1:5432/footwear"
```

> The **application** must connect as a restricted role. `app_runtime` is created
> by the migration with `NOINHERIT` and `NOBYPASSRLS`. If the application
> connects as `postgres`, every RLS policy is bypassed and your security tests
> are meaningless.

### Migrate and seed

```bash
npm run db:migrate    # applies src/db/migrations/*.sql
npm run db:seed       # catalogue, roles, permissions, demo orders
```

### Run

```bash
npm run dev           # http://localhost:3000
```

### Test

```bash
npm run typecheck     # tsc --noEmit, must be clean
npm test              # 19 RLS isolation tests (needs the database running)
npm run test:e2e      # 61 checks (needs the database and the dev server)
```

---

## Environment variables

The showcase reads these, with working local defaults. Copy
`.env.example` to `.env.local` to override them.

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | Application connection — **must** be a restricted role | `postgresql://app_runtime:local_dev_only@127.0.0.1:55432/footwear` |
| `MIGRATION_DATABASE_URL` | Migration connection — needs role creation rights | `postgresql://postgres:postgres@127.0.0.1:55432/footwear` |
| `NEXT_PUBLIC_SITE_URL` | Absolute site URL for metadata | `http://localhost:3000` |
| `SESSION_SECRET` | Session cookie signing secret | dev fallback; set in production |

---

## Deploying

The showcase is a Next.js App Router project and deploys to Vercel or any
Node host. Two things must change before production:

1. `DATABASE_URL` must point at a managed PostgreSQL (Supabase, Neon, RDS).
   Run `npm run db:migrate` against it once — the migrations are plain
   PostgreSQL and work on any managed instance.
2. `SESSION_SECRET` must be set to a long random value.

If you deploy to **Supabase**, the schema is already the schema the skill
documents: apply `src/db/migrations/0001_init.sql` through the Supabase SQL
editor, create the roles by hand (Supabase's SQL editor runs as `postgres`), and
point `DATABASE_URL` at the project with the `app_runtime` password. The
policies are the same policies.

Payments are behind a labelled **test adapter** in this release. See
`universal-premium-web-architect/references/runtime-fallbacks.md` for how to
swap in a real provider without touching the order flow.
