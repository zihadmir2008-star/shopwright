import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { listProducts, getFacets, getCategories, getCollections } from '@/lib/catalog';
import { parseListingParams } from '@/lib/listing-params';
import {
  FilterSidebar,
  ListingToolbar,
  Pagination,
  ProductGrid,
} from '@/components/product-listing';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const collections = await getCollections();
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) return { title: 'Collection not found' };
  return { title: collection.name, description: collection.description };
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const listing = parseListingParams(await searchParams);

  const collections = await getCollections();
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) notFound();

  const query = { ...listing, collection: slug };
  const [result, facets, categories] = await Promise.all([
    listProducts(query),
    getFacets(query),
    getCategories(),
  ]);

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm font-bold text-ink">
        <ol className="flex items-center gap-2">
          <li>
            <a href="/" className="text-ink-muted hover:text-accent">
              Home
            </a>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">{collection.name}</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>{collection.name}</h1>
        {collection.description && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-body">
            {collection.description}
          </p>
        )}
      </header>

      <ListingToolbar
        basePath={`/collection/${slug}`}
        params={query}
        total={result.total}
        pages={result.pages}
        page={result.page}
      />

      <div className="flex flex-col gap-8 lg:flex-row">
        <FilterSidebar
          basePath={`/collection/${slug}`}
          params={query}
          facets={facets}
          categories={categories}
        />
        <div className="min-w-0 flex-1">
          <ProductGrid products={result.products} />
          <Pagination
            basePath={`/collection/${slug}`}
            params={query}
            page={result.page}
            pages={result.pages}
          />
        </div>
      </div>
    </div>
  );
}
