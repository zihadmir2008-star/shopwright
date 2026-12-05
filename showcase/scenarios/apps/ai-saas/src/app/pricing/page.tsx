import type { Metadata } from 'next';
import Link from 'next/link';
import { listPlans } from '@/lib/platform';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Subscription plans. No cart, no checkout — a plan is a subscription, not an order.',
};

export default async function PricingPage() {
  const plans = await listPlans();

  return (
    <section className="cs-container pt-16">
      <p className="cs-eyebrow">Pricing</p>
      <h1 className="cs-display mt-4 max-w-2xl">One subscription. Metered inside it.</h1>
      <p className="mt-5 max-w-2xl text-[var(--color-ink-body)]">
        Every plan includes a monthly token allowance. A run that would exceed the allowance is
        refused before it starts, so the bill is never a surprise. There is no basket and no
        checkout — a plan is a subscription, not an order.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <div key={plan.id} className="cs-panel flex flex-col p-6">
            <p className="cs-eyebrow">{plan.name}</p>
            <p className="cs-stat mt-3">
              {plan.price_cents === 0 ? 'Free' : `$${(plan.price_cents / 100).toFixed(0)}`}
              {plan.price_cents === 0 ? null : (
                <span className="text-sm font-sans text-[var(--color-ink-muted)]"> / month</span>
              )}
            </p>
            <p className="mt-3 text-sm text-[var(--color-ink-body)]">{plan.description}</p>
            <dl className="mt-5 space-y-2 border-t border-[var(--color-line)] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Monthly tokens</dt>
                <dd className="mono text-[var(--color-ink)]">{plan.included_tokens.toLocaleString()}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Billing</dt>
                <dd className="mono text-[var(--color-ink)]">Recurring</dd>
              </div>
            </dl>
            <Link href="/app" className="cs-button mt-6 justify-center">
              Start a trial
            </Link>
          </div>
        ))}
      </div>

      <div className="cs-panel mt-10 p-5">
        <p className="cs-eyebrow">Billing honesty</p>
        <p className="mt-2 max-w-3xl text-sm text-[var(--color-ink-body)]">
          No payment provider is configured in this environment, so this workspace never charges
          anything and never claims to. The subscription state machine is real — trials, active,
          past due and cancelled are all modelled, and a workspace whose payment fails falls back to
          the free allowance instead of keeping paid entitlements.
        </p>
      </div>
    </section>
  );
}
