import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <p className="text-sm uppercase tracking-[0.2em] text-black/60">Error 404</p>
      <h1 className="mt-3 font-heading text-3xl">We could not find that page</h1>
      <p className="mt-4 text-black/75">
        The link may be old, or the piece may have sold out. The collection is still here.
      </p>
      <Link
        href="/shop"
        className="mt-8 inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white"
      >
        Browse the collection
      </Link>
    </div>
  );
}
