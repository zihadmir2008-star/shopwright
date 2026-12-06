import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AddToCartForm } from '@/components/add-to-cart-form';
import { Price } from '@/components/price';
import { findProduct, productArtDataUri, variantsFor } from '@/lib/catalogue';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = findProduct(slug);

  if (!product) {
    notFound();
  }

  const variants = variantsFor(product);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-black/70">
          <li>
            <Link href="/" className="underline-offset-4 hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/shop" className="underline-offset-4 hover:underline">
              Shop
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-black">
            {product.name}
          </li>
        </ol>
      </nav>

      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <Image
          src={productArtDataUri(product)}
          alt={`${product.name} in ${product.options[0]?.label ?? 'the standard finish'}`}
          width={800}
          height={800}
          unoptimized
          className="aspect-square w-full rounded-lg object-cover"
        />

        <div>
          <h1 className="font-heading text-3xl">{product.name}</h1>
          <p className="mt-2 text-black/75">{product.tagline}</p>
          <p className="mt-4 text-xl font-semibold">
            <Price minor={product.priceMinor} currency={product.currency} />
          </p>

          <div className="mt-8">
            <AddToCartForm variants={variants} />
          </div>

          <section aria-labelledby="details-heading" className="mt-10 border-t border-black/10 pt-6">
            <h2 id="details-heading" className="font-heading text-xl">
              Details
            </h2>
            <p className="mt-2 text-black/80">{product.description}</p>
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex gap-2">
                <dt className="font-semibold">Finishes</dt>
                <dd>{variants.map((variant) => variant.label).join(', ')}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold">Reference</dt>
                <dd>{variants.map((variant) => variant.sku).join(', ')}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold">Prices in</dt>
                <dd>{product.currency}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
