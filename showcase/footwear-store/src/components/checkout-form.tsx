'use client';

import { useActionState } from 'react';
import { placeOrderAction, type CheckoutState } from '@/app/actions/order';
import { formatMoney } from '@/lib/money';

export type CheckoutTotals = {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  grandTotal: number;
};

const initialState: CheckoutState = { ok: false };

export function CheckoutForm({
  totals,
  couponCode,
  itemCount,
}: {
  totals: CheckoutTotals;
  couponCode: string | null;
  itemCount: number;
}) {
  const [state, formAction, pending] = useActionState(placeOrderAction, initialState);

  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <fieldset>
          <legend className="font-display text-lg font-bold text-ink">Contact</legend>
          <div className="mt-4">
            <label htmlFor="email" className="field-label">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="field-input"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <span id="email-error" className="field-error">
                {errors.email}
              </span>
            )}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-display text-lg font-bold text-ink">Shipping address</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="shippingName" className="field-label">
                Full name
              </label>
              <input
                id="shippingName"
                name="shippingName"
                required
                autoComplete="name"
                className="field-input"
                aria-invalid={Boolean(errors.shippingName)}
              />
              {errors.shippingName && <span className="field-error">{errors.shippingName}</span>}
            </div>
            <div>
              <label htmlFor="shippingPhone" className="field-label">
                Phone
              </label>
              <input
                id="shippingPhone"
                name="shippingPhone"
                required
                autoComplete="tel"
                className="field-input"
                aria-invalid={Boolean(errors.shippingPhone)}
              />
              {errors.shippingPhone && (
                <span className="field-error">{errors.shippingPhone}</span>
              )}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="line1" className="field-label">
                Address
              </label>
              <input
                id="line1"
                name="line1"
                required
                autoComplete="address-line1"
                className="field-input"
                aria-invalid={Boolean(errors.line1)}
              />
              {errors.line1 && <span className="field-error">{errors.line1}</span>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="line2" className="field-label">
                Apartment, suite, etc. <span className="font-normal text-ink-muted">(optional)</span>
              </label>
              <input
                id="line2"
                name="line2"
                autoComplete="address-line2"
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="city" className="field-label">
                City
              </label>
              <input
                id="city"
                name="city"
                required
                autoComplete="address-level2"
                className="field-input"
                aria-invalid={Boolean(errors.city)}
              />
              {errors.city && <span className="field-error">{errors.city}</span>}
            </div>
            <div>
              <label htmlFor="region" className="field-label">
                State / region
              </label>
              <input
                id="region"
                name="region"
                autoComplete="address-level1"
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="postalCode" className="field-label">
                Postal code
              </label>
              <input
                id="postalCode"
                name="postalCode"
                required
                autoComplete="postal-code"
                className="field-input"
                aria-invalid={Boolean(errors.postalCode)}
              />
              {errors.postalCode && <span className="field-error">{errors.postalCode}</span>}
            </div>
            <div>
              <label htmlFor="country" className="field-label">
                Country code
              </label>
              <input
                id="country"
                name="country"
                defaultValue="US"
                required
                maxLength={2}
                autoComplete="country"
                className="field-input"
                aria-invalid={Boolean(errors.country)}
              />
              {errors.country && <span className="field-error">{errors.country}</span>}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-display text-lg font-bold text-ink">Delivery</legend>
          <div className="mt-4 space-y-3">
            {[
              { id: 'standard', label: 'Standard', detail: '3–5 working days', price: 0 },
              { id: 'express', label: 'Express', detail: '2–3 working days', price: 1200 },
            ].map((tier) => (
              <label
                key={tier.id}
                className="flex cursor-pointer items-center justify-between rounded-2xl border border-line bg-surface-raised px-5 py-4 has-[:checked]:border-ink"
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shippingTier"
                    value={tier.id}
                    defaultChecked={tier.id === 'standard'}
                    className="h-4 w-4 accent-[#b45309]"
                  />
                  <span>
                    <span className="block text-sm font-bold text-ink">{tier.label}</span>
                    <span className="block text-xs text-ink-muted">{tier.detail}</span>
                  </span>
                </span>
                <span className="text-sm font-semibold text-ink">
                  {tier.price === 0 ? 'Free' : formatMoney(tier.price)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-display text-lg font-bold text-ink">Payment</legend>
          <div className="mt-4 rounded-2xl border border-line bg-surface-sunken p-5">
            <p className="text-sm font-bold text-ink">Test payment</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
              No payment provider credentials are configured in this environment, so checkout runs
              against a clearly-labelled <strong>test adapter</strong>. It records a paid payment
              row and an order event. No card is collected and no money moves.
            </p>
          </div>
        </fieldset>
      </div>

      <aside className="lg:sticky lg:top-32 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">
            Order summary
            <span className="ml-2 text-sm font-normal text-ink-muted">
              {itemCount} {itemCount === 1 ? 'pair' : 'pairs'}
            </span>
          </h2>

          <div className="mt-4">
            <label htmlFor="couponCode" className="field-label">
              Discount code
            </label>
            <div className="flex gap-2">
              <input
                id="couponCode"
                name="couponCode"
                defaultValue={couponCode ?? ''}
                placeholder="WELCOME10"
                className="field-input flex-1"
              />
            </div>
          </div>

          <dl className="mt-5 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-body">Subtotal</dt>
              <dd className="font-semibold text-ink">{formatMoney(totals.subtotal)}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd className="font-semibold">−{formatMoney(totals.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-body">Shipping</dt>
              <dd className="font-semibold text-ink">
                {totals.shipping === 0 ? 'Free' : formatMoney(totals.shipping)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-body">Tax (8%)</dt>
              <dd className="font-semibold text-ink">{formatMoney(totals.tax)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base">
              <dt className="font-bold text-ink">Total</dt>
              <dd className="font-bold text-ink">{formatMoney(totals.grandTotal)}</dd>
            </div>
          </dl>

          {state.message && !state.ok && (
            <p role="alert" className="mt-4 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
              {state.message}
            </p>
          )}

          <button type="submit" disabled={pending} className="btn btn-primary btn-lg mt-6 w-full">
            {pending ? 'Placing your order…' : `Place order — ${formatMoney(totals.grandTotal)}`}
          </button>

          <p className="mt-4 text-center text-xs text-ink-muted">
            The total is recalculated on the server from live prices and stock before the order is
            created.
          </p>
        </div>
      </aside>
    </form>
  );
}
