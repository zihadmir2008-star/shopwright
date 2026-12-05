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
  title: 'Shop all products',
  description:
    'Every pair CAIRN & CO. makes â€” sneakers, running shoes, court shoes, formal shoes, trail shoes and boots. Filter by size, colour and price.',
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseListingParams(await searchParams);

  const [{ products, total, pages, page }, facets, categories] = await Promise.all([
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
          <li className="text-ink">Shop</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>Shop all products</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-body">
          Fourteen models, made in one workshop. Use the filters to narrow by size, colour, price
          and rating â€” availability is live, and a sold-out size cannot be added to your bag.
        </p>
      </header>

      <ListingToolbar basePath="/shop" params={params} total={total} />

      <div className="flex flex-col gap-2.5 lg:flex-row">
        <FilterSidebar
          basePath="/shop"
          params={params}
          facets={facets}
          categories={categories}
        />
        <div className="min-w-0 flex-1">
          <ProductGrid products={products} />
          <Pagination basePath="/shop" params={params} 
        page={page}
        pages={pages}
      />
        </div>
      </div>
    </div>
  );
}
