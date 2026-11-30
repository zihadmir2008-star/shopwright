'use client';

import { useActionState } from 'react';
import { saveAddressAction, type AccountState } from '@/app/actions/account';

const initialState: AccountState = { ok: false };

export function AddressForm() {
  const [state, formAction, pending] = useActionState(saveAddressAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="label" className="field-label">
          Label
        </label>
        <input
          id="label"
          name="label"
          defaultValue="Home"
          maxLength={40}
          className="field-input"
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="fullName" className="field-label">
          Full name
        </label>
        <input
          id="fullName"
          name="fullName"
          required
          autoComplete="name"
          className="field-input"
          aria-invalid={Boolean(errors.fullName)}
        />
        {errors.fullName && <span className="field-error">{errors.fullName}</span>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="phone" className="field-label">
          Phone
        </label>
        <input
          id="phone"
          name="phone"
          required
          autoComplete="tel"
          className="field-input"
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && <span className="field-error">{errors.phone}</span>}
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
        <input id="line2" name="line2" autoComplete="address-line2" className="field-input" />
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
        <input id="region" name="region" autoComplete="address-level1" className="field-input" />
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
        />
      </div>

      <label className="flex items-center gap-2 text-sm font-semibold text-ink sm:col-span-2">
        <input type="checkbox" name="isDefault" className="h-4 w-4 accent-[#b45309]" />
        Make this my default address
      </label>

      {state.message && (
        <p
          role="status"
          className={`text-sm font-semibold sm:col-span-2 ${
            state.ok ? 'text-success' : 'text-danger'
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? 'Saving…' : 'Save address'}
        </button>
      </div>
    </form>
  );
}
