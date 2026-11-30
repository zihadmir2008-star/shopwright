'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { loginAction, type AuthState } from '@/app/actions/auth';
import { AuthShell, FieldErrors, FormError } from '@/components/auth-shell';

const initialState: AuthState = { ok: false };

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <AuthShell
      title="Sign in"
      intro="Sign in to see your orders, addresses and saved pairs."
      footer={
        <>
          No account yet?{' '}
          <Link href={`/register?next=${encodeURIComponent(nextPath)}`} className="font-semibold text-accent hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <FormError state={state} />
      <form action={formAction} className="space-y-5">
        <input type="hidden" name="next" value={nextPath} />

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
            aria-describedby={state.fieldErrors?.email ? 'email-error' : undefined}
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
            autoComplete="current-password"
            className="field-input"
          />
        </div>

        <div className="flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="text-ink-muted underline underline-offset-2 hover:text-accent">
            Forgot your password?
          </Link>
        </div>

        <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
