# Deployment runbook — Vercel + managed PostgreSQL

> **Documented, not executed.**
>
> No deployment was performed from this repository. There are no Vercel
> credentials, no Supabase project and no domain here, so nothing in this
> document has been executed against a live system. It is a runbook written to
> be followed by someone who has those credentials — read it as a procedure to
> run, not as a record of a deployment that happened.

---

## 0. What you are deploying

| Piece | What it is | Where it runs |
|---|---|---|
| The storefront and the admin back-office | A Next.js application | Vercel |
| The database | Postgres with row-level security | Managed PostgreSQL (Supabase or equivalent) |
| The files | Product images, generated artwork | Object storage with a CDN in front |
| The secrets | Provider keys, database credentials, the webhook signing secret | The platform's secret store — never the repository |

The rule that everything else follows: **the database is the only place state
lives, and the application never holds a credential the browser can see.**

---

## 1. Environments

Three environments, three sets of credentials, three databases.

| | Development | Preview | Production |
|---|---|---|---|
| Who uses it | You, locally | Every pull request | Customers |
| Database | Local Postgres | A throwaway database per PR | The real one |
| Payment provider | Test mode | Test mode | Live mode |
| Data | Seeded, fake | Seeded, fake | Real |
| Who can reach it | Your machine | Anyone with the URL | Everyone |

**Never point preview at production.** A preview build that talks to the
production database is a data-breach generator: it runs migrations, it seeds,
and it lets anyone with the preview URL read real orders.

### 1.1 One project per environment

Create three separate Vercel projects — `shopwright-preview`,
`shopwright-production`, and a local-only development setup that never talks to
Vercel at all. Set `VERCEL_ENV=preview` on the preview project and assert it at
runtime:

```ts
if (process.env.VERCEL_ENV === 'preview' && process.env.DATABASE_URL === PRODUCTION_DATABASE_URL) {
  throw new Error('A preview deployment is pointing at the production database.');
}
```

That check is cheap, and it is the one that stops a copy-paste mistake from
becoming an incident.

---

## 2. Secrets

### 2.1 What exists

| Secret | Where it lives | Rotates |
|---|---|---|
| `DATABASE_URL` | The app runtime | On a schedule, and after a credential rotation |
| `DATABASE_ADMIN_URL` | The migration job only — never the app | With the database role |
| `PAYMENT_SECRET_KEY` | The app runtime | On the provider's schedule |
| `PAYMENT_WEBHOOK_SECRET` | The app runtime, and the provider's dashboard | Together |
| `SESSION_SECRET` | The app runtime | Rarely; rotating it signs everyone out |
| `RESET_TOKEN_SECRET` | The app runtime | Rarely |
| `EMAIL_API_KEY` | The app runtime | On the provider's schedule |
| `SUPABASE_SERVICE_ROLE_KEY` | **Nothing.** The application must never hold it | — |

### 2.2 The rules

1. **Never in the repository.** No `.env` with values, no key in a
   `NEXT_PUBLIC_` variable, no credential in a CI log.
2. **The service-role key is the one that must not exist in the app.** It
   bypasses row-level security. If the application needs it, the security model
   is wrong — the application should connect as a role that *is* subject to the
   policies.
3. **Scope every credential.** One database role per application, one provider
   key per environment, one token per purpose.
4. **Two secret stores, never one.** Development secrets live in a local `.env`
   that is gitignored. Production secrets live in the platform's environment
   variables. A developer machine never holds a production credential.
5. **Rotation has a procedure.** Not "rotate the key" — *which* key, in *what*
   order, and *how* you know the rotation worked. The webhook signing secret is
   the awkward one: the provider and the application must change together, and
   the provider usually supports two active signatures for exactly this
   window.

### 2.3 CI

CI needs its own credentials, scoped to the repository and to the workflows
that need them. Never give CI the production database credential. The migration
job runs against the preview database.

---

## 3. Migrations

### 3.1 The order

1. The migration runs **before** the new application is deployed, not after.
2. Every migration must be **backwards compatible with the currently running
   version** — because during the deploy, both versions are live at once.
   - Adding a column: add it nullable, or with a default. Never `NOT NULL`
     without a default.
   - Renaming a column: add the new one, write to both, backfill, then drop the
     old one in a later release.
   - Removing a column: stop writing to it, wait one release, then drop it.
3. A migration that takes a lock on a hot table must be written to avoid the
   lock, or scheduled outside business hours.

### 3.2 The rule that catches most mistakes

**Never write a migration that cannot be run twice.** A migration that already
ran must be a no-op the second time. That single rule turns a failed deploy
into a retry instead of a restore.

### 3.3 Rollback

Rolling back a migration is not the same as rolling back the application, and
the two are not always possible:

| Change | Can it be rolled back? | How |
|---|---|---|
| Added a column | Yes | The column stays; the old version ignores it |
| Added a table | Yes | Drop it, or leave it |
| Dropped a column | **No** | The data is gone. Restore from a backup, or stop and decide |
| Renamed a column | **No**, not cleanly | Add the old name back and dual-write, or restore |
| Backfilled data | Only by a new migration | Write the inverse migration |

**Rule: a destructive migration needs a backup that was taken after the last
good deploy and before the migration ran.** Without one, the destructive change
is irreversible, and the runbook has to say so.

---

## 4. Backups

### 4.1 The minimum

- **Automated daily backups**, retained for at least 30 days.
- **Point-in-time recovery** enabled — a daily backup alone means up to 24
  hours of lost orders.
- **A copy outside the provider.** A backup stored only with the provider is
  lost with the provider's account.
- **The backup credential is separate from the application credential**, so a
  compromised application cannot delete the backups.

### 4.2 A restore drill

A backup that has never been restored is a hypothesis. Quarterly:

1. Restore last night's backup into a scratch database.
2. Check the row counts against the production database.
3. Run the application's test suite against the restored database.
4. Record the time it took — that number is your **RTO**.
5. Delete the scratch database.

### 4.3 RPO and RTO

Write both down before you need them:

- **RPO** — how much data you accept losing. With daily backups and no
  point-in-time recovery, that is 24 hours. With point-in-time recovery, it is
  minutes.
- **RTO** — how long a restore is allowed to take. Measure it in the drill, do
  not guess it.

---

## 5. Deploying

### 5.1 The pre-flight

Run in this order, locally, on the commit about to be deployed:

```bash
npm ci                 # a clean install, from the lockfile
npm run typecheck
npm run lint
npm test
npm run build
node scripts/validate-skill.mjs
```

A build that passes locally is necessary and **not sufficient**. It is not
evidence that the deployment succeeded.

### 5.2 The sequence

1. **Tag the release.** A tag is the thing you roll back to.
2. **Back up.** Take a backup right now, not "recently".
3. **Run the migrations** against the production database, from CI, using the
   migration credential.
4. **Deploy** the application. Vercel builds it; the previous deployment stays
   live until the new one passes its checks.
5. **Watch the checks.** The smoke test: home, one product, the cart, the
   checkout, one admin screen, and the health endpoint.
6. **Watch the logs** for five minutes. A deploy that "succeeded" and throws on
   every request is a failed deploy.

### 5.3 The smoke test

```bash
curl -fsS https://your-store.example/            | grep -q '<title>'
curl -fsS https://your-store.example/shop         | grep -q 'products'
curl -fsS -o /dev/null -w '%{http_code}' https://your-store.example/checkout
```

The checkout must **not** return 500. A 404 there is fine for a store with no
products yet; a 500 means the server cannot reach the database.

---

## 6. Rollback

### 6.1 The application

Vercel keeps the previous deployment. In the dashboard: **Deployments → the one
before → ⋮ → Promote to Production**. It takes seconds and it does not touch
the database.

This is why step 3.1 exists: the previous application version has to keep
working against the new schema, because promote-to-production puts it back
immediately, with no migration.

### 6.2 The database

1. **Stop writing.** Put the application in maintenance mode, or scale it to
   zero. A rollback against a live write path loses the writes that happened
   in between.
2. **Decide between the two directions.**
   - *The app is bad, the schema is fine* → promote the previous deployment.
     This is the common case, and it is free.
   - *The schema is bad* → write a **forward** migration that undoes it. Never
     roll the database backwards to a point in time unless you have accepted
     losing every write since that point in time. A restore is the last
     resort, not the first.
3. **Restore from the backup** only when there is no forward migration that
   works, and only after the data loss is understood and accepted.

### 6.3 Which one broke?

| Symptom | Probably |
|---|---|
| 500s on every page, started with the deploy | The application |
| 500s only on the checkout, with an error mentioning a column | The schema |
| 500s that started before the deploy | Neither — look at the provider |
| Slow, with a query in the slow log | A migration that locked a table |

---

## 7. The incident runbook

Keep this next to the deployment runbook, not in a ticket.

1. **Note the time.** It bounds the blast radius.
2. **Read the error, do not guess.** The deploy id, the commit, the failed
   query.
3. **Stop the bleeding before diagnosing.** Promote the previous deployment, or
   put the store in maintenance mode. Diagnosis can wait ninety seconds; a
   broken checkout cannot.
4. **Preserve the evidence.** Copy the logs out before they rotate.
5. **Tell the customer.** If orders were lost or duplicated, say so, with the
   facts, once you know them.
6. **Write it down afterwards.** What happened, what the blast radius was, and
   the one change that would have shortened it.

---

## 8. The manual steps for the owner

This repository cannot deploy anything. These are the steps that need a human
with credentials:

- [ ] Create the Vercel project and link it to the repository
- [ ] Create the managed PostgreSQL project, with row-level security
- [ ] Create the database roles: one per application, none with bypass
- [ ] Put every secret in the platform's environment variables — none in the
      repository
- [ ] Set the preview project's database to a throwaway database
- [ ] Enable point-in-time recovery and the first daily backup
- [ ] Do the first restore drill, and write down how long it took
- [ ] Point the domain at the deployment, and confirm the certificate
- [ ] Run the smoke test above against the live URL
- [ ] Write down the RPO and the RTO
