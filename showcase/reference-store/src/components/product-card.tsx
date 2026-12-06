import Image from 'next/image';
import Link from 'next/link';

import { Price } from '@/components/price';
import { productArtDataUri, type CatalogueProduct } from '@/lib/catalogue';

export type ProductCardProps = {
  product: CatalogueProduct;
};

/**
 * One product in a grid.
 *
 * The image is drawn from the catalogue until the real photography is loaded,
 * and it always carries a description of what it shows.
 */
export function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border border-black/10 bg-white">
      <Link href={`/product/${product.slug}`} className="block">
        <Image
          src={productArtDataUri(product)}
          alt={`${product.name} in ${product.options[0]?.label ?? 'the standard finish'}`}
          width={800}
          height={800}
          unoptimized
          className="aspect-square w-full object-cover"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-heading text-lg">
          <Link
            href={`/product/${product.slug}`}
            className="underline-offset-4 hover:underline"
          >
            {product.name}
          </Link>
        </h3>
        <p className="text-sm text-black/70">{product.tagline}</p>
        <p className="mt-auto pt-2 text-sm font-semibold">
          <Price minor={product.priceMinor} currency={product.currency} />
        </p>
      </div>
    </article>
  );
}
