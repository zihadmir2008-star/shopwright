'use client';

import { useActionState } from 'react';
import { submitContactAction, type ContactState } from '@/app/actions/contact';

const initialState: ContactState = { ok: false };

export function ContactForm() {
  const [state, formAction, pending] = useActionState(submitContactAction, initialState);
  const errors = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <p role="status" className="mt-4 rounded-xl bg-success-soft p-4 text-sm font-semibold text-success">
        {state.message}
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-4 space-y-4">
      <div>
        <label htmlFor="name" className="field-label">
          Your name
        </label>
        <input
          id="name"
          name="name"
          required
          autoComplete="name"
          className="field-input"
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>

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
          aria-invalid={Boolean(errors.email)}
        />
        {errors.email && <span className="field-error">{errors.email}</span>}
      </div>

      <div>
        <label htmlFor="subject" className="field-label">
          Subject
        </label>
        <input
          id="subject"
          name="subject"
          required
          className="field-input"
          aria-invalid={Boolean(errors.subject)}
        />
        {errors.subject && <span className="field-error">{errors.subject}</span>}
      </div>

      <div>
        <label htmlFor="message" className="field-label">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          className="field-input h-auto py-3"
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message && <span className="field-error">{errors.message}</span>}
      </div>

      {state.message && !state.ok && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {state.message}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}
