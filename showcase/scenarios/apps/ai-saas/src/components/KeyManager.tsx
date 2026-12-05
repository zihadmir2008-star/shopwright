'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ApiKeyRecord } from '@/lib/auth';

/**
 * Issues and revokes API keys through the server.
 *
 * The plaintext secret comes back exactly once, in this response, and is never
 * fetched again — there is no endpoint that can return it a second time.
 */
export function KeyManager({ keys }: { keys: ApiKeyRecord[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/api-keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const payload = (await response.json()) as { ok?: boolean; secret?: string; message?: string };
      if (!response.ok || !payload.ok || !payload.secret) {
        setError(payload.message ?? 'The key could not be issued.');
        return;
      }
      setSecret(payload.secret);
      setName('');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/api-keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!response.ok) {
        const payload = (await response.json()) as { message?: string };
        setError(payload.message ?? 'The key could not be revoked.');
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
    <div className="grid gap-4">
      <form onSubmit={onCreate} className="grid gap-3">
        <label className="block">
          <span className="cs-eyebrow">Key name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={60}
            placeholder="CI pipeline"
            className="cs-field mt-2"
          />
        </label>
        <button type="submit" className="cs-button justify-center" disabled={busy}>
          Issue key
        </button>
      </form>

      {secret ? (
        <div className="rounded-md border border-[var(--color-accent-dim)] bg-[var(--color-accent-soft)] p-4">
          <p className="cs-eyebrow text-[var(--color-accent)]">Copy this now</p>
          <p className="mono mt-2 break-all text-sm text-[var(--color-ink)]">{secret}</p>
          <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
            This is the only time the secret is shown. It is not recoverable.
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="border-t border-[var(--color-line)] pt-4">
        <p className="cs-eyebrow">Issued keys</p>
        {keys.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
            No keys issued for this workspace.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {keys.map((key) => (
              <li
                key={key.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--color-line)] px-3 py-2"
              >
                <span className="text-sm text-[var(--color-ink)]">{key.name}</span>
                <span className="mono text-xs text-[var(--color-ink-muted)]">{key.prefix}…</span>
                {key.revoked_at ? (
                  <span className="cs-badge text-[var(--color-danger)]">revoked</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRevoke(key.id)}
                    disabled={busy}
                    className="cs-badge text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                  >
                    Revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
