'use client';

import { useState } from 'react';

/**
 * The contact form posts to a route handler so the validation, the honeypot
 * and the rate limit all run on the server. Nothing is trusted from here.
 */
export function ContactForm() {
  const [state, setState] = useState<
    { kind: 'idle' } | { kind: 'sending' } | { kind: 'ok' } | { kind: 'error'; message: string; fields?: Record<string, string> }
  >({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;

    setState({ kind: 'sending' });
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
      };

      if (response.ok && payload.ok) {
        setState({ kind: 'ok' });
        form.reset();
        return;
      }
      setState({
        kind: 'error',
        message: payload.error ?? 'Something went wrong. Please try again.',
        fields: payload.fieldErrors,
      });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  if (state.kind === 'ok') {
    return (
      <div className="pf-rule border-t-[var(--color-ink)] pt-8" role="status">
        <h2 className="font-[family-name:var(--font-display)] text-2xl">Thank you — it arrived.</h2>
        <p className="mt-2 max-w-prose text-[var(--color-ink-soft)]">
          We read everything ourselves and usually reply within two working days. If it is urgent,
          call the studio on the number in the footer.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="pf-eyebrow">Your name</span>
          <input
            name="name"
            required
            maxLength={80}
            className="pf-field mt-2"
            aria-describedby={state.kind === 'error' && state.fields?.name ? 'name-error' : undefined}
          />
          {state.kind === 'error' && state.fields?.name ? (
            <p id="name-error" className="pf-error">
              {state.fields.name}
            </p>
          ) : null}
        </label>

        <label className="block">
          <span className="pf-eyebrow">Email</span>
          <input
            name="email"
            type="email"
            required
            maxLength={160}
            className="pf-field mt-2"
            aria-describedby={state.kind === 'error' && state.fields?.email ? 'email-error' : undefined}
          />
          {state.kind === 'error' && state.fields?.email ? (
            <p id="email-error" className="pf-error">
              {state.fields.email}
            </p>
          ) : null}
        </label>
      </div>

      <label className="block">
        <span className="pf-eyebrow">Budget (optional)</span>
        <input
          name="budget"
          maxLength={60}
          placeholder="e.g. £12–20k"
          className="pf-field mt-2"
        />
      </label>

      <label className="block">
        <span className="pf-eyebrow">What are you making?</span>
        <textarea
          name="message"
          required
          maxLength={4000}
          rows={6}
          className="pf-field mt-2"
          aria-describedby={
            state.kind === 'error' && state.fields?.message ? 'message-error' : undefined
          }
        />
        {state.kind === 'error' && state.fields?.message ? (
          <p id="message-error" className="pf-error">
            {state.fields.message}
          </p>
        ) : null}
      </label>

      {/* Honeypot — hidden from people, irresistible to bots. */}
      <div aria-hidden="true" className="absolute left-[-9999px] top-[-9999px] h-px w-px overflow-hidden">
        <label>
          Company
          <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.kind === 'error' ? (
        <p className="pf-error" role="alert">
          {state.message}
        </p>
      ) : null}

      <div>
        <button type="submit" className="pf-button" disabled={state.kind === 'sending'}>
          {state.kind === 'sending' ? 'Sending…' : 'Send message'}
        </button>
      </div>
    </form>
  );
}
