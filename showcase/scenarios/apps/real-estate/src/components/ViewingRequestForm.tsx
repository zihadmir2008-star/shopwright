'use client';

import { useState } from 'react';

/**
 * Requests a viewing.
 *
 * The browser sends who the visitor is and when they want to come. It sends
 * nothing about which agent owns the listing — the server resolves that from
 * the property, so a lead can never be attached to the wrong agent.
 */
export function ViewingRequestForm({
  propertyId,
  propertyTitle,
}: {
  propertyId: string;
  propertyTitle: string;
}) {
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'busy' }
    | { kind: 'done' }
    | { kind: 'error'; message: string; fields?: Record<string, string> }
  >({ kind: 'idle' });

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;

    setState({ kind: 'busy' });
    try {
      const response = await fetch('/api/viewings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...data, propertyId }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        fieldErrors?: Record<string, string>;
      };

      if (response.ok && payload.ok) {
        setState({ kind: 'done' });
        form.reset();
        return;
      }
      setState({
        kind: 'error',
        message: payload.message ?? 'Something went wrong. Please try again.',
        fields: payload.fieldErrors,
      });
    } catch {
      setState({ kind: 'error', message: 'Network error. Please try again.' });
    }
  }

  if (state.kind === 'done') {
    return (
      <div className="rounded-lg border border-[var(--color-teal)] bg-[var(--color-teal-soft)] p-5" role="status">
        <h3 className="text-lg text-[var(--color-ink)]">Your request is with the agent.</h3>
        <p className="mt-2 text-sm text-[var(--color-ink-body)]">
          Somebody will call you about {propertyTitle}. No deposit, no account, no commitment.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="re-eyebrow">Name</span>
          <input name="name" required maxLength={80} className="re-field mt-1.5" />
          {state.kind === 'error' && state.fields?.name ? (
            <p className="re-error">{state.fields.name}</p>
          ) : null}
        </label>
        <label className="block">
          <span className="re-eyebrow">Email</span>
          <input name="email" type="email" required maxLength={160} className="re-field mt-1.5" />
          {state.kind === 'error' && state.fields?.email ? (
            <p className="re-error">{state.fields.email}</p>
          ) : null}
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="re-eyebrow">Phone</span>
          <input name="phone" type="tel" required maxLength={40} className="re-field mt-1.5" />
          {state.kind === 'error' && state.fields?.phone ? (
            <p className="re-error">{state.fields.phone}</p>
          ) : null}
        </label>
        <label className="block">
          <span className="re-eyebrow">Preferred date</span>
          <input name="requestedDate" type="date" required className="re-field mt-1.5" />
          {state.kind === 'error' && state.fields?.requestedDate ? (
            <p className="re-error">{state.fields.requestedDate}</p>
          ) : null}
        </label>
      </div>

      <label className="block">
        <span className="re-eyebrow">Anything we should know</span>
        <textarea
          name="message"
          rows={3}
          maxLength={1000}
          className="re-field mt-1.5"
          placeholder="Times that suit you, the area you are looking in, anything at all."
        />
      </label>

      {state.kind === 'error' ? (
        <p className="re-error" role="alert">
          {state.message}
        </p>
      ) : null}

      <button type="submit" className="re-button justify-center" disabled={state.kind === 'busy'}>
        {state.kind === 'busy' ? 'Sending…' : 'Request a viewing'}
      </button>
    </form>
  );
}
