'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type { AuthState } from '@/app/actions/auth';

const initialState: AuthState = { ok: false };

export function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  return (
    <div className="container-page py-14 md:py-20">
      <div className="mx-auto max-w-md">
        <div className="rounded-3xl border border-line bg-surface-raised p-8 md:p-10">
          <h1 className="text-2xl">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-body">{intro}</p>
          <div className="mt-8">{children}</div>
        </div>
        <div className="mt-6 text-center text-sm text-ink-muted">{footer}</div>
      </div>
    </div>
  );
}

export function FieldErrors({
  state,
  field,
}: {
  state: AuthState;
  field: string;
}) {
  const message = state.fieldErrors?.[field];
  if (!message) return null;
  return (
    <span id={`${field}-error`} className="field-error">
      {message}
    </span>
  );
}

export function FormError({ state }: { state: AuthState }) {
  if (!state.message || state.ok) return null;
  return (
    <p
      role="alert"
      className="mb-5 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger"
    >
      {state.message}
    </p>
  );
}

export { initialState, Link };
