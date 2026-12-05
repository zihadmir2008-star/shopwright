import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listProducts, getFacets, getCategories } from '@/lib/catalog';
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
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) return { title: 'Category not found' };
  return {
    title: category.name,
    description:
      category.description ?? `Shop the ${category.name} range from CAIRN & CO.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const listing = parseListingParams(await searchParams);

  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const params2 = { ...listing, category: slug, page: 1 };
  const [{ products, total, pages, page }, facets] = await Promise.all([
    listProducts(params2),
    getFacets(),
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
          <li>
            <a href="/shop" className="text-ink-muted hover:text-accent">
              Shop
            </a>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">{category.name}</li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1>{category.name}</h1>
        {category.description && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-body">{category.description}</p>
        )}
      </header>

      <ListingToolbar
        basePath={`/category/${slug}`}
        params={params2}
        total={total}
       
      />

      <div className="flex flex-col gap-2.5 lg:flex-row">
        <FilterSidebar
          basePath={`/category/${slug}`}
          params={params2}
          facets={facets}
          categories={categories}
        />
        <div className="min-w-0 flex-1">
          <ProductGrid products={products} />
          <Pagination basePath={`/category/${slug}`} params={params2} 
        page={page}
        pages={pages}
      />
        </div>
      </div>
    </div>
  );
}
