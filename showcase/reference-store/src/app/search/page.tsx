import Link from 'next/link';

import { EmptyState } from '@/components/empty-state';
import { ProductCard } from '@/components/product-card';
import { listProducts } from '@/lib/catalogue';

export const metadata = {
  title: 'Search',
  description: 'Find a piece in the collection.',
};

/**
 * Search over the catalogue.
 *
 * The search runs on the server against the catalogue that is loaded for the
 * request. Once the catalogue is large enough to need a search index, this
 * page is where that query goes.
 */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = (raw ?? '').trim();
  const needle = query.toLowerCase();

  const results =
    needle.length === 0
      ? []
      : listProducts().filter(
          (product) =>
            product.name.toLowerCase().includes(needle) ||
            product.tagline.toLowerCase().includes(needle) ||
            product.description.toLowerCase().includes(needle),
        );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl">Search</h1>

      <form method="get" role="search" className="mt-6 flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1">
          <label htmlFor="q" className="block text-sm font-semibold">
            Search the collection
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="For example, tote"
            className="mt-1 h-11 w-full rounded-md border border-black/20 bg-white px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
        >
          Search
        </button>
      </form>

      {needle.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="What are you looking for?"
            description="Search by name or by what the piece is for. The collection is small enough that the whole catalogue fits in the search box."
            action={
              <Link
                href="/shop"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
              >
                Browse everything instead
              </Link>
            }
          />
        </div>
      ) : results.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={`Nothing matched "${query}"`}
            description="Try a shorter word, or look through the whole collection. If we do not make it yet, ask us and we will tell you."
            action={
              <Link
                href="/contact"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
              >
                Ask us for it
              </Link>
            }
          />
        </div>
      ) : (
        <section aria-labelledby="results-heading" className="mt-8">
          <h2 id="results-heading" className="text-sm" role="status">
            {results.length} {results.length === 1 ? 'piece matches' : 'pieces match'} &ldquo;{query}&rdquo;
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((product) => (
              <li key={product.slug}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
