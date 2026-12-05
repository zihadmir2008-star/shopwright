'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function CheckoutButton({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function place() {
    setState('busy');
    try {
      const response = await fetch('/api/checkout', { method: 'POST' });
      const payload = (await response.json()) as { ok?: boolean; reference?: string; message?: string };
      if (!response.ok || !payload.ok) {
        setState('error');
        setMessage(payload.message ?? 'The order could not be placed.');
        return;
      }
      router.push(`/orders?placed=${encodeURIComponent(payload.reference ?? '')}`);
      router.refresh();
    } catch {
      setState('error');
      setMessage('Network error. Please try again.');
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={place}
        disabled={disabled || state === 'busy'}
        className="mk-button mk-button-platform w-full"
      >
        {state === 'busy' ? 'Placing the order…' : 'Place the order'}
      </button>
      {state === 'error' ? (
        <p className="mk-error mt-2" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export function SignInForm({
  endpoint,
  hint,
}: {
  endpoint: string;
  hint: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(payload.message ?? 'Those details did not match.');
        return;
      }
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <label className="block">
        <span className="mk-eyebrow">Email</span>
        <input name="email" type="email" required className="mk-field mt-1.5" />
      </label>
      <label className="block">
        <span className="mk-eyebrow">Password</span>
        <input name="password" type="password" required className="mk-field mt-1.5" />
      </label>
      {error ? (
        <p className="mk-error" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="mk-button w-full" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="text-xs text-[var(--color-ink-muted)]">{hint}</p>
    </form>
  );
}
