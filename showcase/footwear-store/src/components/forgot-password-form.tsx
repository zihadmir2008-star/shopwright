'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { requestPasswordResetAction, type AuthState } from '@/app/actions/auth';
import { AuthShell, FormError } from '@/components/auth-shell';

const initialState: AuthState = { ok: false };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  if (state.ok) {
    return (
      <AuthShell
        title="Check your email"
        intro="If that address has an account, a reset link is on its way."
        footer={
          <Link href="/login" className="font-semibold text-accent hover:underline">
            Back to sign in
          </Link>
        }
      >
        <p role="status" className="rounded-xl bg-success-soft p-4 text-sm font-semibold text-success">
          {state.message}
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      intro="Tell us the address on your account and we will send a link to set a new password."
      footer={
        <Link href="/login" className="font-semibold text-accent hover:underline">
          Back to sign in
        </Link>
      }
    >
      <FormError state={state} />
      <form action={formAction} className="space-y-5">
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
          />
        </div>
        <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full">
          {pending ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}
