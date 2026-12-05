import type { Metadata } from 'next';
import Link from 'next/link';
import { listProducts, getFacets, getCategories } from '@/lib/catalog';
import { parseListingParams } from '@/lib/listing-params';
import {
  FilterSidebar,
  ListingToolbar,
  Pagination,
  ProductGrid,
} from '@/components/product-listing';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search the CAIRN & CO. range by model, colour or material.',
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseListingParams(await searchParams);
  const q = params.q ?? '';

  const [result, facets, categories] = await Promise.all([
    listProducts(params),
    getFacets(),
    getCategories(),
  ]);

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm font-bold text-ink">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">Search</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>Search results</h1>
        <p className="mt-3 text-sm text-ink-body">
          {q ? (
            <>
              {result.total} {result.total === 1 ? 'result' : 'results'} for{' '}
              <span className="font-semibold text-ink">&ldquo;{q}&rdquo;</span>
            </>
          ) : (
            'Type a model, a colour or a material into the search box in the header.'
          )}
        </p>
      </header>

      <ListingToolbar
        basePath="/search"
        params={params}
        total={result.total}
      />

      <div className="flex flex-col gap-2.5 lg:flex-row">
        <FilterSidebar basePath="/search" params={params} facets={facets} categories={categories} />
        <div className="min-w-0 flex-1">
          <ProductGrid products={result.products} />
          <Pagination
            basePath="/search"
            params={params}
            page={result.page}
            pages={result.pages}
          />
        </div>
      </div>
    </div>
  );
}
