import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProductBySlug, getRelatedProducts } from '@/lib/catalog';
import { ProductPurchasePanel } from '@/components/product-purchase-panel';
import { ProductCard, Stars } from '@/components/product-card';
import { formatMoney } from '@/lib/money';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: 'Product not found' };
  return {
    title: product.name,
    description: product.subtitle ?? product.description.slice(0, 155),
    openGraph: {
      title: `${product.name} — CAIRN & CO.`,
      description: product.subtitle ?? product.description.slice(0, 155),
      images: [product.imageUrl],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const related = await getRelatedProducts(product.id, product.categorySlug);
  const gallery = product.images.length > 0 ? product.images : [
    { id: 'fallback', url: product.imageUrl, alt: product.imageAlt, variantId: null },
  ];

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-8 text-sm font-bold text-ink">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li>
            <Link href="/shop" className="text-ink-muted hover:text-accent">
              Shop
            </Link>
          </li>
          {product.categorySlug && product.categoryName && (
            <>
              <li aria-hidden="true" className="text-ink-muted">
                /
              </li>
              <li>
                <Link
                  href={`/category/${product.categorySlug}`}
                  className="text-ink-muted hover:text-accent"
                >
                  {product.categoryName}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">{product.name}</li>
        </ol>
      </nav>

      {/* Two-column split, 565px + 565px — the reference's product layout ---
          The 1142px content box less a 12px gutter is exactly two 565px
          columns, which is what the reference measures. */}
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-3">
        {/* Gallery ---------------------------------------------------------- */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-surface-raised">
            <Image
              src={gallery[0].url}
              alt={gallery[0].alt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 560px"
              className="object-contain p-8"
            />
          </div>
          {gallery.length > 1 && (
            <ul className="mt-4 flex gap-3">
              {gallery.map((image) => (
                <li key={image.id}>
                  <div className="relative h-[125px] w-[125px] overflow-hidden rounded-xl border border-line bg-surface-raised">
                    <Image
                      src={image.url}
                      alt={image.alt}
                      fill
                      sizes="125px"
                      className="object-contain p-2"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary ---------------------------------------------------------- */}
        <div>
          <h1>{product.name}</h1>
          {product.subtitle && (
            <p className="mt-2 text-base text-ink-muted">{product.subtitle}</p>
          )}

          {product.ratingCount > 0 && (
            <div className="mt-4 flex items-center gap-3">
              <Stars value={product.ratingAvg} count={product.ratingCount} />
              <a href="#reviews" className="text-sm text-ink-muted underline underline-offset-2">
                Read reviews
              </a>
            </div>
          )}

          <div className="mt-7">
            <ProductPurchasePanel
              productId={product.id}
              productSlug={product.slug}
              productName={product.name}
              basePrice={product.basePrice}
              compareAt={product.compareAt}
              variants={product.variants}
            />
          </div>

          {/* Product information ------------------------------------------- */}
          <div className="mt-10 border-t border-line pt-8">
            <h2 className="font-display text-lg font-bold text-ink">About this pair</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-body">{product.description}</p>

            <dl className="mt-7 space-y-5">
              {product.fitNotes && (
                <div className="rounded-xl bg-surface-sunken p-5">
                  <dt className="text-xs font-bold uppercase tracking-[0.14em] text-accent">
                    Fit
                  </dt>
                  <dd className="mt-1.5 text-sm text-ink-body">{product.fitNotes}</dd>
                </div>
              )}
              {product.materials && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                    Materials
                  </dt>
                  <dd className="mt-1 text-sm text-ink-body">{product.materials}</dd>
                </div>
              )}
              {product.careInstructions && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                    Care
                  </dt>
                  <dd className="mt-1 text-sm text-ink-body">{product.careInstructions}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Reviews ------------------------------------------------------------- */}
      <section id="reviews" className="mt-20 scroll-mt-28 border-t border-line pt-12">
        <h2 className="section-heading">
          <span>Reviews</span>
        </h2>
        {product.reviews.length === 0 ? (
          <p className="mx-auto max-w-md text-center text-sm text-ink-muted">
            No reviews yet for this model. If you have bought a pair, we would like to hear how it
            wears.
          </p>
        ) : (
          <ul className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
            {product.reviews.map((review) => (
              <li key={review.id} className="rounded-2xl border border-line bg-surface-raised p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-ink">{review.authorName}</p>
                  <Stars value={review.rating} />
                </div>
                {review.title && (
                  <h3 className="mt-3 font-display text-base font-bold text-ink">{review.title}</h3>
                )}
                <p className="mt-2 text-sm leading-relaxed text-ink-body">{review.body}</p>
                <p className="mt-3 text-xs text-ink-muted">
                  {review.createdAt}
                  {review.authorName ? '' : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Related ------------------------------------------------------------- */}
      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="section-heading">
            <span>Related products</span>
          </h2>
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-4">
            {related.map((item) => (
              <ProductCard
                key={item.slug}
                product={{
                  id: item.slug,
                  slug: item.slug,
                  name: item.name,
                  subtitle: null,
                  basePrice: item.price,
                  compareAt: null,
                  imageUrl: item.imageUrl,
                  imageAlt: `${item.name} side profile`,
                  ratingAvg: 0,
                  ratingCount: 0,
                  colourNames: [],
                  sizes: [],
                  availableSizes: [],
                  variants: [],
                }}
              />
            ))}
          </div>
        </section>
      )}

      <p className="mt-16 text-center text-xs text-ink-muted">
        Prices shown in US dollars. {formatMoney(product.basePrice)} for {product.name}.
      </p>
    </div>
  );
}
