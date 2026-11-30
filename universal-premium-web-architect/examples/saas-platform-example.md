# Worked Example — "Build a modern AI SaaS platform."

**This is the skill's own output for that request.**

> "Build a modern AI SaaS platform."

Note the contrast with the shoe example: **no cart, no product grid, no variant
model, no discount engine.** A SaaS platform is not a storefront with a different
theme. It has a different architecture, a different admin surface and a different
conversion action. Forcing ecommerce mechanics onto it would be the single most
common way a one-sentence brief goes wrong.

---

## 1. Classification

| Field | Value | Reasoning |
|---|---|---|
| Industry | Software / AI tooling | "AI SaaS platform" names both the category and the delivery model |
| Website category | Web application with a marketing surface | "Platform" means a multi-tenant product, not a brochure |
| Primary archetype | **SaaS platforms** | Direct match |
| Secondary archetype | AI web applications | The feature is model-backed and streaming |
| Business objective | Acquire and retain teams paying for AI capacity | "Platform" implies multi-tenant, metered usage |
| Primary conversion action | Start trial → invite teammates → first successful run | The value moment is the first successful AI output, not "add to cart" |
| Target audience | Technical and semi-technical teams, 5–50 people, desktop-heavy | "Platform" + "AI" |
| Price tier | Subscription | SaaS defaults to a recurring plan |
| Region | Not stated → English, USD, en-US | Deferred |

---

## 2. Brand and design direction

**Brand:** *Latchkey* — an AI research workspace for product teams.

**Personality:** precise · calm · legible · unhurried.

**How this differs from the footwear example — deliberately:**

| Aspect | Footwear | SaaS | Why |
|---|---|---|---|
| Register | Premium, editorial, material | Clinical, technical, information-first | Software should look like software |
| Palette | Cognac + warm paper | Cool slate + one electric blue accent, **dark mode first** | Data-dense UI reads better on cool neutrals; dark reduces eye strain for long sessions |
| Type | Cormorant display + Inter | One grotesque (Inter) + JetBrains Mono for values | A decorative serif in a data table is a liability. The personality comes from colour and spacing, not a second typeface |
| Imagery | Product photography | **Product screenshots and data, not stock photos** | Nobody buys software because of a smiling model |
| Signature device | The material spec strip | **The run inspector** — every AI run shows its inputs, model, tokens, cost and output in one panel, appearing everywhere | It is the product's most distinctive idea, so it repeats |
| Motion | Slow, restrained, 250 ms | Fast and functional, 150 ms, no decorative animation | Users are working, not browsing |
| Radius | Mixed 12/4 px | Uniform 8 px, 1 px borders, minimal shadow | Flat surfaces read as precise |
| Imagery density | Large, hero-scale | Small thumbnails and charts | The content is the interface |

**Anti-patterns to avoid:** the generic purple-indigo AI gradient; floating glass
cards; fake dashboard screenshots with fabricated metrics; a "Contact sales" form
where a self-serve trial is the point; an illustration where a screenshot belongs.

---

## 3. Route map

### Marketing surface
| Route | Purpose |
|---|---|
| `/` | Product-led home — the interface *is* the hero |
| `/features` | Capability detail |
| `/pricing` | Plans, usage-based tiers, comparison |
| `/docs` | Documentation shell |
| `/blog` | Engineering and product writing |
| `/security` | Trust, data handling, compliance posture |
| `/about` | Company |

### Application (authenticated)
| Route | Purpose |
|---|---|
| `/app` | Workspace dashboard — recent runs, usage, quota |
| `/app/runs` | Run history, filters, search |
| `/app/runs/[id]` | **The run inspector** — inputs, model, tokens, cost, output, feedback |
| `/app/documents` | Uploaded sources (if the product ingests documents) |
| `/app/usage` | Usage and spend, with a chart and a budget cap |
| `/app/settings/general` | Workspace name, slug, locale |
| `/app/settings/members` | Members, roles, invitations |
| `/app/settings/api-keys` | Keys, shown once, revocable |
| `/app/settings/billing` | Plan, payment method, invoices |
| `/app/settings/usage-limits` | Per-member limits |
| `/sign-in`, `/sign-up`, `/forgot-password` | Auth |

### Admin (internal operator console)
`/admin` (tenants, revenue, health) · `/admin/tenants` · `/admin/tenants/[id]` ·
`/admin/plans` · `/admin/models` (which models are enabled and at what markup) ·
`/admin/coupons` · `/admin/reviews` (feedback moderation) · `/admin/content` ·
`/admin/staff` · `/admin/audit`

**No `/admin/products`, no `/admin/orders`, no `/admin/inventory`.** Replacing the
ecommerce admin modules with domain-appropriate ones is a requirement, not a
preference — see `references/admin-dashboard-blueprint.md`.

---

## 4. Key data entities

| Entity | Why it exists |
|---|---|
| `tenants` | The workspace/customer account. Every other row is scoped to one |
| `users` | A human. Belongs to one or more tenants via `tenant_members` |
| `tenant_members` | Membership + per-tenant role (owner / admin / member / viewer) |
| `api_keys` | Hashed at rest; prefix shown, secret shown once. Scoped to a tenant |
| `plans` | Subscription tiers and their entitlements |
| `subscriptions` | A tenant's plan, status, period, quantity |
| `usage_records` | Per run: tokens, requests, model, cost. The metering source of truth |
| `usage_periods` | Aggregated usage per tenant per period, for fast quota checks |
| `documents` | Uploaded sources: name, size, mime, storage path, status, chunk count |
| `runs` | One AI invocation: tenant, user, model, prompt, status, tokens, cost, latency |
| `run_feedback` | Thumbs up/down + a comment, tied to a run |
| `invitations` | Pending workspace invitations |
| `audit_logs` | Operator and tenant-admin actions |
| `api_events` | Inbound/outbound API call log (provider, endpoint, status, latency) |
| `webhook_events` | Outbound webhook deliveries with idempotency keys and retry state |

**Explicitly not modelled:** no `products`, `variants`, `cart_items`, `coupons` with
percentage discounts, `shipments`, `reviews` with star ratings. A plan and a
subscription are not a product and an order.

---

## 5. Backend and security decisions

**Stack:** Next.js 15 App Router · React 19 · TypeScript strict · Tailwind CSS v4 ·
shadcn/ui · `motion` (minimal) · Supabase (Postgres/Auth/Storage) · zod · Server
Actions for mutations, Route Handlers for the public API and webhooks · Vercel.

| Decision | Reason |
|---|---|
| **Auth-first**, not commerce-first | The first session is the product's entry point |
| Streaming responses for AI output | Long generations must stream; a 30-second spinner is a failure |
| Run creation is a Server Action; the browser posts a prompt and receives a stream | Keeps the provider key server-side and lets the server meter and log |
| Usage is metered **server-side** from `usage_records`, never from the client | A client-reported token count is a billing bug |
| Quota is checked before the provider call | Prevents a runaway tenant from creating a large bill |
| Every tenant-scoped query includes `tenant_id` **and** RLS enforces it | Tenant isolation must not depend on remembering to filter |
| API keys are hashed at rest; the plaintext is shown exactly once | A database dump must not yield usable keys |
| Per-tenant rate limits, per-key and per-IP | One tenant must not be able to exhaust the provider account |
| Provider prompt data is **not** logged by default | Prompts may contain customer data. Log a hash and metadata instead |
| Billing goes through the payment adapter, with `subscriptions` instead of `orders` | Same adapter, different domain model |
| Audit log covers role changes, key creation and revocation, exports, and plan changes | These are the high-impact actions |

**Prompt-data handling** is the AI-specific security concern and deserves its own
note: the application stores prompts and outputs (that is the product), but it must
not write them to application logs, must not send them to analytics, and must
document the retention window for the AI provider.

---

## 6. Admin surface

| Module | SaaS-specific content |
|---|---|
| Overview | Tenant count, MRR, churn signals, provider spend and margin, error rate |
| Tenants | List, detail, plan, usage, member count, impersonation (read-only, audited) |
| Plans | Tiers, entitlements, limits, price |
| Models | Which upstream models are enabled, default routing, markup |
| Coupons | Credit grants, % discounts, trial extensions |
| Reviews | Run feedback moderation |
| Content | Marketing site pages, docs shell, blog |
| Staff | Operator roles |
| Audit | Operator actions |
| Settings | Platform defaults, feature flags, email templates |

**Different from the shoe build:** no product CRUD, no category tree, no shipping,
no inventory, no refund flow. Instead: tenants, plans, entitlements, model routing
and usage margin — the operational equivalents.

---

## 7. The five journeys to test

1. **Sign up → verify email → create a workspace → first successful AI run.** The
   value moment, end to end, including the streaming output.
2. **Usage is metered and the quota blocks at the limit.** The provider is not called
   once the quota is exhausted, and the user sees a clear message.
3. **Tenant isolation.** A member of tenant A cannot read tenant B's runs, documents,
   usage or members — via the UI, via a Server Action, and via the database.
4. **API key lifecycle.** Create → copy once → use it → revoke it → confirm it stops
   working.
5. **Billing.** Start a trial → it converts to a paid plan → the invoice appears →
   a failed payment does **not** silently grant paid entitlements.

Admin journey: sign in as an operator → suspend a tenant → confirm the tenant's
members lose access immediately → confirm the action is in the audit log.

---

## 8. Assumptions

| # | Assumption | Default | Reversible? |
|---|---|---|---|
| 1 | The AI provider is configurable | One provider behind an internal interface | Yes |
| 2 | Usage is metered per token | Token-based, with per-tenant caps | Yes — a different meter is a new `usage_records` variant |
| 3 | Self-serve trial, no sales gate | 14-day trial, no card required | Yes |
| 4 | Multi-tenancy is workspace-scoped | One tenant per workspace, not per organisation | Partly — a schema change if organisations are needed |
| 5 | No SSO in v1 | Email + password, Google sign-in | Yes — additive |
| 6 | Billing is monthly | Monthly plans, annual later | Yes |
| 7 | Documents are optional | The product works without uploads | Yes |

---

## 9. Questions that would be asked

1. **Which AI provider(s) — and is document ingestion in scope?**
   *Why it matters:* changes the run schema, the file-handling surface and the
   security posture around prompt data. **Default:** one provider, text-only runs,
   documents supported but optional.
2. **Usage-based billing or seat-based?**
   *Why it matters:* seat-based is far simpler; usage-based needs metering and a
   quota engine. **Default:** seat-based plans with a monthly usage cap.
3. **Is there a free tier, and what does it allow?**
   *Why it matters:* determines whether abuse controls are on the critical path.
   **Default:** a limited free tier with strict rate limits.

---

## 10. Acceptance criteria

**Core**
- [ ] A new user can sign up, verify, create a workspace and complete a first AI run
      with a streamed response.
- [ ] Usage is recorded server-side for every run and shown in the usage page.

**Isolation and security**
- [ ] A user in tenant A cannot read tenant B's runs, documents, usage or members by
      any route, including a direct database query with a user-scoped client.
- [ ] API key secrets are shown once, stored hashed, and revoked immediately.
- [ ] The provider API key never appears in the client bundle or in any log line.
- [ ] Prompts and outputs are excluded from application logs and analytics.
- [ ] Per-tenant rate limits are enforced and return `429`.
- [ ] The quota blocks a run before the provider is called.

**Admin**
- [ ] An operator can suspend a tenant and access is revoked immediately.
- [ ] Operator actions are recorded in the audit log with the actor.

**Quality**
- [ ] Dark mode is the default and the light theme passes contrast at every level.
- [ ] The run inspector renders inputs, model, tokens, cost and output correctly, and
      the values match `usage_records`.
- [ ] All six viewports reviewed with no overflow and no console errors.
- [ ] axe-core reports no serious or critical violations.
- [ ] No fabricated metrics anywhere — every dashboard number comes from the
      database, and empty states say so.

Related: `references/industry-archetypes.md` ·
`references/admin-dashboard-blueprint.md` · `references/backend-architecture.md` ·
`references/authentication-and-rbac.md` · `references/design-system-playbook.md`
