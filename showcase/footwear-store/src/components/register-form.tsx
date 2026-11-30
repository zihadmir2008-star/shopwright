'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { registerAction, type AuthState } from '@/app/actions/auth';
import { AuthShell, FieldErrors, FormError } from '@/components/auth-shell';

const initialState: AuthState = { ok: false };

export function RegisterForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(registerAction, initialState);

  return (
    <AuthShell
      title="Create an account"
      intro="Keep your size on file, track your orders and save pairs for later."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href={`/login?next=${encodeURIComponent(nextPath)}`}
            className="font-semibold text-accent hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <FormError state={state} />
      <form action={formAction} className="space-y-5">
        <input type="hidden" name="next" value={nextPath} />

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="firstName" className="field-label">
              First name
            </label>
            <input
              id="firstName"
              name="firstName"
              required
              autoComplete="given-name"
              className="field-input"
              aria-invalid={Boolean(state.fieldErrors?.firstName)}
            />
            <FieldErrors state={state} field="firstName" />
          </div>
          <div>
            <label htmlFor="lastName" className="field-label">
              Last name
            </label>
            <input
              id="lastName"
              name="lastName"
              required
              autoComplete="family-name"
              className="field-input"
              aria-invalid={Boolean(state.fieldErrors?.lastName)}
            />
            <FieldErrors state={state} field="lastName" />
          </div>
        </div>

        <div>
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
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
          <FieldErrors state={state} field="email" />
        </div>

        <div>
          <label htmlFor="password" className="field-label">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            className="field-input"
            aria-invalid={Boolean(state.fieldErrors?.password)}
          />
          <FieldErrors state={state} field="password" />
          <span className="mt-1.5 block text-xs text-ink-muted">
            At least 10 characters. We store only a scrypt hash of it.
          </span>
        </div>

        <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full">
          {pending ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
