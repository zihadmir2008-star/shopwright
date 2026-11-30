'use client';

import { useActionState } from 'react';
import { updateProfileAction, type AccountState } from '@/app/actions/account';

const initialState: AccountState = { ok: false };

export function ProfileForm({
  firstName,
  lastName,
  email,
}: {
  firstName: string;
  lastName: string;
  email: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="firstName" className="field-label">
          First name
        </label>
        <input
          id="firstName"
          name="firstName"
          required
          defaultValue={firstName}
          autoComplete="given-name"
          className="field-input"
          aria-invalid={Boolean(errors.firstName)}
        />
        {errors.firstName && <span className="field-error">{errors.firstName}</span>}
      </div>

      <div>
        <label htmlFor="lastName" className="field-label">
          Last name
        </label>
        <input
          id="lastName"
          name="lastName"
          required
          defaultValue={lastName}
          autoComplete="family-name"
          className="field-input"
          aria-invalid={Boolean(errors.lastName)}
        />
        {errors.lastName && <span className="field-error">{errors.lastName}</span>}
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="email" className="field-label">
          Email address
        </label>
        <input
          id="email"
          value={email}
          readOnly
          disabled
          className="field-input cursor-not-allowed bg-surface-sunken text-ink-muted"
        />
        <span className="mt-1.5 block text-xs text-ink-muted">
          Changing the email on an account requires verification, so it is not editable here.
        </span>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="phone" className="field-label">
          Phone <span className="font-normal text-ink-muted">(optional)</span>
        </label>
        <input id="phone" name="phone" autoComplete="tel" className="field-input" />
      </div>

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
          {pending ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
