import Link from 'next/link';

import { EmptyState } from '@/components/empty-state';
import { ProductCard } from '@/components/product-card';
import { listProducts, type CatalogueProduct } from '@/lib/catalogue';

type SortKey = 'featured' | 'price-low' | 'price-high' | 'name';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-low', label: 'Price, low to high' },
  { value: 'price-high', label: 'Price, high to low' },
  { value: 'name', label: 'Name' },
];

function parseSort(value: string | string[] | undefined): SortKey {
  const raw = Array.isArray(value) ? value[0] : value;
  const match = SORT_OPTIONS.find((option) => option.value === raw);
  return match ? match.value : 'featured';
}

function sortProducts(products: readonly CatalogueProduct[], sort: SortKey): CatalogueProduct[] {
  const sorted = [...products];
  if (sort === 'price-low') {
    sorted.sort((a, b) => a.priceMinor - b.priceMinor);
  } else if (sort === 'price-high') {
    sorted.sort((a, b) => b.priceMinor - a.priceMinor);
  } else if (sort === 'name') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
  return sorted;
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const sort = parseSort(params.sort);
  const products = sortProducts(listProducts(), sort);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl">The collection</h1>
      <p className="mt-2 max-w-prose text-black/75">
        Everything we currently make in hand-made leather bags, with the price of each piece shown up front.
      </p>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-4">
        <p className="text-sm" role="status">
          {products.length} {products.length === 1 ? 'piece' : 'pieces'} available
        </p>
        <form method="get" className="flex items-end gap-2">
          <div>
            <label htmlFor="sort" className="block text-sm font-semibold">
              Sort by
            </label>
            <select
              id="sort"
              name="sort"
              defaultValue={sort}
              className="mt-1 h-11 rounded-md border border-black/20 bg-white px-3 text-sm"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center rounded-md border border-black/20 px-4 text-sm"
          >
            Apply
          </button>
        </form>
      </div>

      {products.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Nothing is listed yet"
            description="The collection is being photographed. Ask us what is coming and we will tell you first."
            action={
              <Link
                href="/contact"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
              >
                Ask us what is coming
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <li key={product.slug}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
