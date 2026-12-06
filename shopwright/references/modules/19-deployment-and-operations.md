# Module 19 — Deployment and operations

The build that was never deployed is a demo. This module covers getting it into an
environment, keeping it there, and being able to undo it.

## Scope

**In scope.** Environment separation, secrets handling, the deployment pipeline,
migrations in the release path, backups, monitoring, rollback, and the incident
readiness a store needs before it takes real orders.

**Out of scope.** Choosing a hosting platform (the references cover two). This
module is platform-neutral and states the rules that apply anywhere.

**The rule.** Every environment has its own credentials, its own database, and its
own deploy. There is no shared secret between them and no manual step that is not
written down.

## Environments

| | Development | Preview | Production |
|---|---|---|---|
| Purpose | The developer's machine | Per-pull-request review | The live shop |
| Database | A local or containerised copy | A throwaway copy, seeded | The real one |
| Data | Seeded, fake | Seeded, fake | Real |
| Credentials | Local, in an untracked file | Generated per run | Stored in the platform's secret store |
| Deploy | `npm run dev` | On every pull request | On merge to the main branch |
| Emails | Written to a local mailbox | Captured | Sent |

**A preview environment must never point at production.** A migration that runs in a
preview must never have been applied to the production database. The connection
string is the thing to check, every time.

## Secrets

| Rule | Reason |
|---|---|
| One secret per environment | A leaked preview credential does not reach production |
| Least privilege | A credential does exactly one job |
| Rotatable | A rotation is a configuration change, not an incident |
| Never in the repository | Not in a source file, not in a lockfile, not in a workflow log |
| Never in the client bundle | A `NEXT_PUBLIC_` variable is public |
| Read from the platform | The platform injects it at runtime or build time |

The rotation procedure is written down before it is needed: which secret, which
platform, in which order, and what to do if the old one is still valid.

## The deployment pipeline

```
 1  Checkout the exact commit
 2  Install with a lockfile, from the registry, with the integrity hashes checked
 3  Typecheck, lint, unit tests, integration tests
 4  Build
 5  Apply migrations — before the new code starts serving
 6  Deploy the new build
 7  Run a smoke check against the live origin
 8  Keep the previous build available for rollback
```

Migrations run **before** the new code serves traffic, and every migration must be
backwards compatible with the code that is still running. That is what makes a
rollback possible: the old code has to survive the new schema.

## Data model

The operational structures:

| Artefact | Purpose |
|---|---|
| Migration files | Applied in filename order, never edited after being applied |
| Backup snapshot | A restorable copy taken before a risky migration |
| Restore runbook | The exact steps to restore, tested at least once |
| Incident log | What happened, when, and what was done |

## Routes

No public routes. Two operational surfaces:

| Route | Purpose |
|---|---|
| `/health` | A liveness check. Returns 200 while the process is up |
| `/health/ready` | A readiness check. Returns 200 only when the database is reachable and the migrations are applied |

Neither returns internal detail. A health endpoint that leaks a connection string
or a stack trace is a disclosure.

## UI states

| State | Behaviour |
|---|---|
| Planned maintenance | A maintenance page that says what is happening and when it will end, and that an order placed just before is still safe |
| Degraded mode | A banner saying which part is affected. A read-only store that still takes orders into a queue is better than a hard failure |
| Migration failed | The deploy stops. The previous build keeps serving. The error goes to the team, not to the customer |
| Health check failing | The platform removes the instance from rotation. The customer sees nothing |
| Rollback in progress | The previous build is restored and the traffic is switched back |
| Certificate expiring | An alert before the renewal date, not after a failure |

## Security requirements

- **The default branch is protected.** It requires a review and a passing check.
- **The workflow uses least-privilege permissions.** The deployment workflow needs
  deployment access, not repository administration.
- **Third-party actions are pinned** to a major version and reviewed before they are
  added. A workflow that fetches an unpinned action can execute anything.
- **Dependencies are installed from a lockfile**, with integrity hashes checked, and
  the audit runs in the pipeline.
- **Secrets are masked in logs.** A secret in a workflow log is a secret in a public
  repository's history.
- **The build is reproducible.** The same commit produces the same artefact.
- **The production database is never reachable from a preview environment.**
- **Backups are encrypted**, and a restore has been rehearsed. An untested backup is
  a hypothesis.
- **The production origin sets strict headers**: HSTS, a content security policy, a
  frame-ancestors policy, `nosniff`, a referrer policy and a permissions policy.
- **Monitoring does not leak personal data.** An error report must not carry an
  address, an email address or a token.

## Acceptance tests

1. The deploy runs typecheck, lint, tests and the build before anything is
   released.
2. A migration failure stops the deploy and leaves the previous version serving.
3. Migrations are applied in order, and an already-applied migration is never
   edited.
4. A rollback restores the previous build without a data migration, because the
   migrations are backwards compatible.
5. The production database is not reachable from the preview environment. A test
   asserts the connection string differs.
6. No secret appears in a build log or in the client bundle.
7. The health endpoints reveal no internal detail.
8. A backup is taken before a risky migration, and a restore has been performed at
   least once in a rehearsal environment.
9. The strict security headers are present on the production origin, and the checks
   are automated.
10. The production environment has its own credentials for every secret, and none of
    them is shared with another environment.

## Do not

- Do not deploy from a local machine to production.
- Do not run a migration and a deploy as one irreversible step.
- Do not edit a migration that has already been applied.
- Do not keep a manual step in someone's head instead of in a runbook.
- Do not share a credential between environments.
- Do not treat an untested backup as a backup.
- Do not let a workflow fetch an unpinned third-party action.
- Do not expose internal detail on a health endpoint.
- Do not leave the default branch unprotected.
