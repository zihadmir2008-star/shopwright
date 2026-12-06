/**
 * The loading state.
 *
 * It is a skeleton of the page, not a spinner: the shape of the content is
 * already there, so the page does not jump when the content arrives.
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16" aria-busy="true" aria-live="polite">
      <p className="text-sm font-semibold">Loading the storefront</p>
      <div aria-hidden="true" className="mt-6 h-10 w-72 animate-pulse rounded bg-black/10" />
      <div aria-hidden="true" className="mt-4 h-6 w-full max-w-xl animate-pulse rounded bg-black/10" />
      <div aria-hidden="true" className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-lg bg-black/10" />
        <div className="h-72 animate-pulse rounded-lg bg-black/10" />
        <div className="h-72 animate-pulse rounded-lg bg-black/10" />
      </div>
    </div>
  );
}
