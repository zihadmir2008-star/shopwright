import Link from 'next/link';
import { getSettings, listPlans } from '@/lib/platform';

export default async function HomePage() {
  const [settings, plans] = await Promise.all([getSettings(), listPlans()]);

  return (
    <>
      <section className="cs-container pt-20 pb-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="cs-eyebrow">{settings.product_tagline}</p>
            <h1 className="cs-display mt-5">
              Every run keeps its prompt, its model, its cost and its latency.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-[var(--color-ink-body)]">
              Cassini is an evaluation workspace. Point it at a task, run it, and the result stays
              attached to the evidence that produced it — so a release decision is a comparison, not
              an opinion.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/app" className="cs-button">
                Open the console
              </Link>
              <Link href="/pricing" className="cs-button cs-button-ghost">
                See plans
              </Link>
            </div>
            <p className="cs-badge cs-badge-accent mt-8">
              {settings.adapter_note ?? 'Runs use a deterministic local test adapter.'}
            </p>
          </div>

          {/* The product is the interface — the hero is a real panel, not a stock photo. */}
          <div className="lg:col-span-5">
            <div className="cs-panel p-5">
              <div className="flex items-center justify-between border-b border-[var(--color-line)] pb-3">
                <span className="cs-eyebrow">Run inspector</span>
                <span className="mono text-[var(--color-ink-muted)]">cassini-core</span>
              </div>
              <dl className="cs-kv mt-4">
                <dt>Status</dt>
                <dd className="text-[var(--color-accent)]">succeeded</dd>
                <dt>Model</dt>
                <dd>cassini-core</dd>
                <dt>Input tokens</dt>
                <dd>284</dd>
                <dt>Output tokens</dt>
                <dd>131</dd>
                <dt>Cost</dt>
                <dd>0.0024 USD</dd>
                <dt>Latency</dt>
                <dd>147 ms</dd>
              </dl>
              <div className="mt-4 rounded-md border border-[var(--color-line)] bg-[var(--color-surface-sunken)] p-3">
                <p className="mono text-xs leading-relaxed text-[var(--color-ink-body)]">
                  Extractive summary: the three longest claims in the prompt, ranked by length and
                  returned verbatim.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="cs-container pt-14" aria-labelledby="capabilities">
        <h2 id="capabilities" className="text-2xl">
          What it does
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              title: 'Runs, not chat',
              body: 'A run is a record: prompt, model, tokens, cost, latency, status. It can be compared against the next one.',
            },
            {
              title: 'Metered server-side',
              body: 'Usage comes from what the provider actually did, never from a number the browser sent. The quota is checked before the call.',
            },
            {
              title: 'Tenant isolation',
              body: 'Every row is scoped to a workspace, and the scope is derived from the session rather than from a request.',
            },
            {
              title: 'Keys shown once',
              body: 'API secrets are hashed at rest. Revoking a key takes effect on the next request.',
            },
            {
              title: 'Plans, not a cart',
              body: 'Cassini is a subscription. There is no basket, no checkout and no shipping address anywhere in the product.',
            },
            {
              title: 'Honest by default',
              body: 'When no model provider is configured, the platform says so instead of inventing a completion.',
            },
          ].map((item) => (
            <div key={item.title} className="cs-panel p-5">
              <h3 className="text-base text-[var(--color-ink)]">{item.title}</h3>
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="cs-container pt-16" aria-labelledby="plans-preview">
        <h2 id="plans-preview" className="text-2xl">
          Plans
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.id} className="cs-panel p-5">
              <p className="cs-eyebrow">{plan.name}</p>
              <p className="cs-stat mt-2">
                {plan.price_cents === 0 ? 'Free' : `$${(plan.price_cents / 100).toFixed(0)}`}
                {plan.price_cents === 0 ? null : (
                  <span className="text-sm text-[var(--color-ink-muted)]"> / month</span>
                )}
              </p>
              <p className="mt-2 text-sm text-[var(--color-ink-muted)]">{plan.description}</p>
            </div>
          ))}
        </div>
        <Link href="/pricing" className="cs-button cs-button-ghost mt-6">
          Compare plans
        </Link>
      </section>
    </>
  );
}
