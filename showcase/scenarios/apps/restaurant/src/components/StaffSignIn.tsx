'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Staff sign-in.
 *
 * Posts to the session route handler, which sets an httpOnly cookie. The
 * server re-reads that cookie on every request, so the admin surface is
 * protected server-side and not by hiding a link.
 */
export function StaffSignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/sign-in', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.message ?? 'That email and password do not match.');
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
    <form onSubmit={onSubmit} noValidate className="grid max-w-sm gap-4">
      <label className="block">
        <span className="rest-eyebrow">Email</span>
        <input
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          autoComplete="username"
          className="rest-field mt-2"
        />
      </label>

      <label className="block">
        <span className="rest-eyebrow">Password</span>
        <input
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          autoComplete="current-password"
          className="rest-field mt-2"
        />
      </label>

      {error ? (
        <p role="alert" className="rest-error">
          {error}
        </p>
      ) : null}

      <div>
        <button type="submit" className="rest-button" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </form>
  );
}
