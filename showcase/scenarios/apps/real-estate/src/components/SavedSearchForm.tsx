'use client';

import { useState } from 'react';

export function SavedSearchForm({ currentFilters }: { currentFilters: Record<string, string> }) {
  const [state, setState] = useState<
    { kind: 'idle' } | { kind: 'busy' } | { kind: 'done' } | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget).entries()) as Record<string, string>;
    setState({ kind: 'busy' });
    try {
      const response = await fetch('/api/saved-searches', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: data.email, filters: currentFilters }),
      });
      const payload = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !payload.ok) {
        setState({ kind: 'error', message: payload.message ?? 'Could not save that search.' });
        return;
      }
      setState({ kind: 'done' });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  if (state.kind === 'done') {
    return (
      <p className="rounded-lg border border-[var(--color-teal)] bg-[var(--color-teal-soft)] p-4 text-sm" role="status">
        Saved. We will write when something matching comes up. One email per match, and no more.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <label className="block">
        <span className="re-eyebrow">Email address</span>
        <input
          name="email"
          type="email"
          required
          maxLength={160}
          className="re-field mt-1.5"
          placeholder="you@example.com"
        />
      </label>
      {state.kind === 'error' ? (
        <p className="re-error" role="alert">
          {state.message}
        </p>
      ) : null}
      <button type="submit" className="re-button justify-center" disabled={state.kind === 'busy'}>
        {state.kind === 'busy' ? 'Saving…' : 'Save this search'}
      </button>
    </form>
  );
}
