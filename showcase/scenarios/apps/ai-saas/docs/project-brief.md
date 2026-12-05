# Project Brief — Cassini

**Scenario B** · "Build a premium AI SaaS platform." · Archetypes 7 (AI web applications) + 6 (SaaS platforms)

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Software / AI tooling | "AI SaaS platform" |
| Website category | **SaaS application with a marketing surface** | "Platform" means multi-tenant, not a brochure |
| Primary archetype | **AI web applications** | The feature is model-backed and metered |
| Secondary archetype | **SaaS platforms** | It owns tenancy, plans and billing |
| Business objective | Sign up teams, run metered work, upgrade the plan | The value moment is the first successful run |
| Primary conversion action | **Start a trial → run a job** | Not "add to cart" |
| Target audience | Engineers and technical teams, low tolerance for marketing fluff | "AI" and "platform" |
| Price tier | Subscription | SaaS defaults to recurring |
| Region / locale | Not stated → English, USD | Deferred |

## 2. Brand and positioning

**Cassini** — an evaluation workspace for teams that ship on evidence.
Personality: precise, calm, legible.

The premise: the product *is* the interface. There is no stock-photo hero and no
ornate illustration; the landing page shows a real run inspector, because that
panel is the product.

## 3. Design direction

| Aspect | Direction | Reference |
|---|---|---|
| Mood | Dark, quiet, precise — a console, not a poster | Archetype 7 register |
| Type direction | `Space Grotesk` display, `Inter` UI, `JetBrains Mono` for model names, run ids and costs. A model id in a proportional face is a lie about its kind. | — |
| Palette direction | Near-black `#07080a`, one luminous chartreuse `#c6f24e`, flat 8 px panels with 1 px borders | — |
| Imagery direction | Screenshots and data — there is no photography in this archetype | — |
| Signature device | The **run inspector**: inputs, model, tokens, cost and latency in one strip, on the landing page, in the console and on every run | — |
| Motion personality | Fast and functional, 140 ms, no decorative motion; skeletons, never spinners that never resolve | — |

**Deliberately not:** the generic purple-indigo AI gradient, floating glass cards,
a "Contact sales" form where self-serve is the point, or a fake dashboard.

## 4. Key user journeys

1. Sign in → the workspace console shows allowance, remaining tokens and the run list.
2. Run a job → the quota is checked **before** the model is called → the run is
   metered server-side and appears in the inspector.
3. Hit the quota → the run is refused, nothing is metered, and the refusal says why.
4. Issue an API key → the secret is shown once and only its hash is stored; revoke
   it and it stops working immediately.
5. A workspace whose payment failed falls back to the free allowance instead of
   keeping paid entitlements.

## 5. Page inventory

### Public

| Route | Page | Purpose | Key sections | Auth |
|---|---|---|---|---|
| `/` | Home | Product-led landing | Run inspector, capabilities, plans | No |
| `/pricing` | Pricing | Plans and comparison | Plan cards, billing honesty note | No |
| `/sign-in` | Sign in | The entry point | Form, seeded member | No |

### Authenticated (member)

| Route | Page | Purpose | Auth |
|---|---|---|---|
| `/app` | Console | Allowance, usage, recent runs, new run | Member |
| `/app/runs` | Run history | Every run, filterable | Member |
| `/app/runs/[id]` | Run inspector | Inputs, model, tokens, cost, output | Member |
| `/app/usage` | Usage | Metered usage records | Member |
| `/app/settings/api-keys` | API keys | Issue and revoke | Member |

### Admin

| Route | Page | Purpose | Permission |
|---|---|---|---|
| `/admin` | Operator console | Workspaces, runs, subscription state | Operator |

**No cart. No checkout. No SKU.** The only commerce is a plan and a subscription.

## 6. Data entities

| Entity | Purpose | Key relationships |
|---|---|---|
| `saas_workspaces` | The tenant, its plan code and its subscription status | Has many members, runs, usage records |
| `saas_members` | A human in a workspace, with a role | Belongs to a workspace |
| `saas_plans` | Tiers, allowances and prices | Referenced by a workspace |
| `saas_subscriptions` | The paid state and the period | Belongs to a workspace |
| `saas_runs` | One invocation: model, prompt, status, output, tokens, cost, latency | Belongs to a workspace and a member |
| `saas_usage_records` | The metering source of truth — one row per run | Belongs to a workspace and a run |
| `saas_api_keys` | Hashed keys with a prefix | Belongs to a workspace |
| `saas_sessions` | Hashed session tokens | Belongs to a member |
| `saas_site_settings` | Product name, tagline, adapter note | — |

## 7. Backend architecture

Next.js 16 · React 19 · TypeScript strict · Tailwind v4 · PostgreSQL 19 with RLS.

The application connects as `app_runtime` — `NOINHERIT`, `NOBYPASSRLS`, no table
privileges of its own — and assumes a scoped role inside a transaction per
request. Tenant scope is derived from the session's member id by a
`SECURITY DEFINER` helper, so a client can never widen its own scope by naming a
workspace.

Three rules are enforced server-side rather than in the interface:

1. **The quota is checked before the adapter is called.** A refused run is
   recorded as `rejected` and produces no usage record.
2. **Metering is computed from what the adapter actually did**, never from a
   client-reported token count.
3. **A `past_due` subscription resolves to the free allowance**, so a failed
   payment never silently grants paid entitlements.

## 8. Integrations

| Integration | Purpose | Credentials required | Status |
|---|---|---|---|
| PostgreSQL 19 (local, embedded) | All data | None | Implemented |
| Model provider | Inference | Provider API key | **Not available** — a deterministic local **test adapter** sits behind the same interface, and every surface says so |
| Payment provider | Subscription billing | Provider API key | **Not available** — subscription state is modelled, nothing is charged, and the pricing page says so |

## 9. Assumptions and open questions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | One provider behind an interface | Yes | Yes |
| 2 | Metering is token-based | With a per-workspace cap | Yes |
| 3 | Self-serve trial, no sales gate | Yes | Yes |
| 4 | Billing is monthly | Monthly | Yes |

## 10. Acceptance criteria

- [x] No product, variant, cart, order, payment, coupon or inventory table exists.
- [x] The quota is checked before the adapter runs; a refused run meters nothing.
- [x] A `past_due` subscription falls back to the free allowance.
- [x] A member of one workspace cannot read another workspace's runs.
- [x] An API key's plaintext is shown once, stored only as a hash, and stops working on revocation.
- [x] Typecheck, lint, 12 database-backed assertions and the production build all pass.
