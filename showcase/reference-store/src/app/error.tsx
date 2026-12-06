'use client';

import Link from 'next/link';

/**
 * The error boundary.
 *
 * It offers a retry, because most failures here are transient: a database
 * that was asleep, a provider that timed out.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center" role="alert">
      <p className="text-sm uppercase tracking-[0.2em] text-black/60">Something went wrong</p>
      <h1 className="mt-3 font-heading text-3xl">This page did not load</h1>
      <p className="mt-4 text-black/75">
        Nothing was charged and no order was lost. Trying again usually works.
      </p>
      {error.digest ? (
        <p className="mt-2 text-sm text-black/60">Reference: {error.digest}</p>
      ) : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-6 text-sm"
        >
          Back to the shop
        </Link>
      </div>
    </div>
  );
}
