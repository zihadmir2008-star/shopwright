'use client';

import { useActionState } from 'react';

import { placeOrder } from '@/app/checkout/actions';

const INITIAL_STATE: { errors: Record<string, string>; orderId: string | null } = {
  errors: {},
  orderId: null,
};

const COUNTRIES = [
  { code: 'AU', label: 'Australia' },
  { code: 'CA', label: 'Canada' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'IE', label: 'Ireland' },
  { code: 'JP', label: 'Japan' },
  { code: 'NZ', label: 'New Zealand' },
  { code: 'SG', label: 'Singapore' },
  { code: 'US', label: 'United States' },
];

/**
 * The checkout form.
 *
 * The fields are validated by the shared schema on the server, and the same
 * schema is used here so the shopper sees the problem before the round trip.
 */
export function CheckoutForm() {
  const [state, formAction, pending] = useActionState(placeOrder, INITIAL_STATE);
  const errors = state.errors;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {errors.cart ? (
        <p role="alert" className="rounded-md border border-red-900/30 bg-red-50 px-4 py-3 text-sm">
          {errors.cart}
        </p>
      ) : null}

      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-semibold">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'email-error' : undefined}
          className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
        />
        {errors.email ? (
          <p id="email-error" className="text-sm text-red-800">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="fullName" className="block text-sm font-semibold">
          Full name
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={errors.fullName ? 'fullName-error' : undefined}
          className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
        />
        {errors.fullName ? (
          <p id="fullName-error" className="text-sm text-red-800">
            {errors.fullName}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="addressLine1" className="block text-sm font-semibold">
          Address
        </label>
        <input
          id="addressLine1"
          name="addressLine1"
          type="text"
          autoComplete="address-line1"
          required
          aria-invalid={errors.addressLine1 ? true : undefined}
          aria-describedby={errors.addressLine1 ? 'addressLine1-error' : undefined}
          className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
        />
        {errors.addressLine1 ? (
          <p id="addressLine1-error" className="text-sm text-red-800">
            {errors.addressLine1}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="city" className="block text-sm font-semibold">
            City
          </label>
          <input
            id="city"
            name="city"
            type="text"
            autoComplete="address-level2"
            required
            aria-invalid={errors.city ? true : undefined}
            aria-describedby={errors.city ? 'city-error' : undefined}
            className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
          />
          {errors.city ? (
            <p id="city-error" className="text-sm text-red-800">
              {errors.city}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="postalCode" className="block text-sm font-semibold">
            Postal code
          </label>
          <input
            id="postalCode"
            name="postalCode"
            type="text"
            autoComplete="postal-code"
            required
            aria-invalid={errors.postalCode ? true : undefined}
            aria-describedby={errors.postalCode ? 'postalCode-error' : undefined}
            className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
          />
          {errors.postalCode ? (
            <p id="postalCode-error" className="text-sm text-red-800">
              {errors.postalCode}
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="country" className="block text-sm font-semibold">
            Country
          </label>
          <select
            id="country"
            name="country"
            autoComplete="country"
            required
            aria-invalid={errors.country ? true : undefined}
            aria-describedby={errors.country ? 'country-error' : undefined}
            className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
          >
            <option value="">Choose a country</option>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.label}
              </option>
            ))}
          </select>
          {errors.country ? (
            <p id="country-error" className="text-sm text-red-800">
              {errors.country}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="phone" className="block text-sm font-semibold">
            Phone <span className="font-normal text-black/60">(optional)</span>
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? 'phone-error' : undefined}
            className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
          />
          {errors.phone ? (
            <p id="phone-error" className="text-sm text-red-800">
              {errors.phone}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? 'Placing the order' : 'Place the order'}
      </button>
    </form>
  );
}
