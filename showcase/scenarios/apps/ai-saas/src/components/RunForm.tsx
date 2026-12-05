'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MODELS } from '@/lib/ai-adapter';

/**
 * Creates a run through the server. The browser sends a prompt and a model —
 * never a token count, never a cost, never a total.
 */
export function RunForm() {
  const router = useRouter();
  const [model, setModel] = useState(MODELS[0]);
  const [prompt, setPrompt] = useState('');
  const [state, setState] = useState<
    { kind: 'idle' } | { kind: 'busy' } | { kind: 'error'; message: string }
  >({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ kind: 'busy' });
    try {
      const response = await fetch('/api/runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model, prompt }),
      });
      const payload = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !payload.ok) {
        setState({ kind: 'error', message: payload.message ?? 'The run was refused.' });
        return;
      }
      setPrompt('');
      setState({ kind: 'idle' });
      router.refresh();
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label className="block">
        <span className="cs-eyebrow">Model</span>
        <select
          value={model}
          onChange={(event) => setModel(event.target.value)}
          className="cs-field mt-2"
        >
          {MODELS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="cs-eyebrow">Prompt</span>
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={6}
          required
          minLength={8}
          maxLength={4000}
          placeholder="What should the workspace evaluate?"
          className="cs-field mt-2"
        />
      </label>

      {state.kind === 'error' ? (
        <p className="text-sm text-[var(--color-warn)]" role="alert">
          {state.message}
        </p>
      ) : null}

      <button type="submit" className="cs-button justify-center" disabled={state.kind === 'busy'}>
        {state.kind === 'busy' ? 'Running…' : 'Run'}
      </button>
      <p className="text-xs text-[var(--color-ink-muted)]">
        The quota is checked on the server before the adapter is called. If the run would exceed the
        allowance it is refused and nothing is metered.
      </p>
    </form>
  );
}
