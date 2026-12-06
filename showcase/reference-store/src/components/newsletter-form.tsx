'use client';

import { useState, type FormEvent } from 'react';
import { z } from 'zod';

/**
 * The newsletter form.
 *
 * It checks the address in the browser and reports success locally. The next
 * step is a server action that writes the address to
 * `newsletter_subscribers`; the unique constraint on that table is what stops
 * the same address being stored twice.
 */
const EMAIL = z.email('Enter a valid email address.');

export function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const parsed = EMAIL.safeParse(email.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.');
      setSubscribed(false);
      return;
    }
    setError(null);
    setSubscribed(true);
  }

  if (subscribed) {
    return (
      <div role="status" className="rounded-lg border border-black/10 bg-white p-5">
        <p className="font-heading text-lg">You are on the list</p>
        <p className="mt-1 text-sm text-black/70">
          We will write to {email.trim()} when there is something worth writing about.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      <div className="space-y-2">
        <label htmlFor="newsletter-email" className="block text-sm font-semibold">
          Email address
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'newsletter-email-error' : undefined}
          className="h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
        />
        {error ? (
          <p id="newsletter-email-error" role="alert" className="text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
      >
        Join the list
      </button>
    </form>
  );
}
