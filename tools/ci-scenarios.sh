#!/usr/bin/env bash
#
# Builds, starts and exercises the five scenario applications.
#
# The per-app suites test the service layer. This exercises the HTTP routes:
# the public pages, the session cookie, the write paths and the refusal paths.
# It is the only check that would notice a route handler that throws or a
# privilege the runtime role does not hold.
#
#   bash tools/ci-scenarios.sh
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCENARIOS="$ROOT/showcase/scenarios"
cd "$SCENARIOS"

# npm 11 blocks a dependency's install scripts by default, which leaves esbuild
# without its native binary and embedded-postgres without its hydrated links.
# `npm rebuild` does not lift the block; run the two scripts explicitly.
node "$ROOT/tools/run-postinstalls.mjs" "$SCENARIOS"

wait_for_port() {
  local port="$1"
  for _ in $(seq 1 60); do
    if node -e "require('net').connect(${port},'127.0.0.1').on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))" 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  echo "timed out waiting for port ${port}" >&2
  return 1
}

APPS=(portfolio ai-saas restaurant real-estate marketplace)

# One PostgreSQL cluster for every workspace; each app owns its own database.
node scripts/db-server.mjs > "$SCENARIOS/.pgdata-ci.log" 2>&1 &
# Wait for the server to answer a query. A TCP connect succeeds while PostgreSQL
# is still starting up, and the first real query then fails with "the database
# system is starting up" inside the migration.
node "$ROOT/tools/wait-for-postgres.mjs" 55440 "$SCENARIOS"

# The row-level-security gate for the commerce schema the scaffold generator
# emits. It applies the generated migrations to a database of its own and
# proves, against PostgreSQL itself, that every write policy states a WITH
# CHECK clause, that a forbidden write is refused and that an allowed write
# lands.
node scripts/rls-gate.mjs

for app in "${APPS[@]}"; do
  npm run db:migrate --workspace "scenario-${app}"
  npm run db:seed --workspace "scenario-${app}"
  npm run build --workspace "scenario-${app}"
done

# The database-level suites: every application's own assertions, and the two
# shared packages'. They run against the cluster started above, one workspace
# after another. The route-level smoke test below exercises the HTTP surface;
# this exercises the data layer underneath it.
npm run test --workspaces

for app in "${APPS[@]}"; do
  (cd "$SCENARIOS/apps/$app" && npm run start > ".ci-server.log" 2>&1 &)
done

for port in 3101 3102 3103 3104 3105; do
  wait_for_port "$port"
done

node "$ROOT/tools/smoke-scenarios.mjs"
