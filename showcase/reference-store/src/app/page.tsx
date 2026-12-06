import Link from 'next/link';

import { ProductCard } from '@/components/product-card';
import { listProducts } from '@/lib/catalogue';

export default function HomePage() {
  const featured = listProducts().slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="grid gap-10 py-16 md:grid-cols-2 md:items-center md:py-24">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-black/60">hand-made leather bags</p>
          <h1 className="mt-4 font-heading text-4xl">Aurelia Leatherworks</h1>
          <p className="mt-4 max-w-prose text-lg text-black/75">Every bag is cut, stitched and finished by one pair of hands in our workshop.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white"
            >
              Shop the collection
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-6 text-sm"
            >
              Ask us a question
            </Link>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="aspect-4/5 w-full rounded-lg"
          style={{ backgroundColor: '#1C1917' }}
        />
      </section>

      <section aria-labelledby="featured-heading" className="border-t border-black/10 py-12">
        <h2 id="featured-heading" className="font-heading text-2xl">
          Featured pieces
        </h2>
        <p className="mt-2 text-sm text-black/70">
          A few of the pieces in hand-made leather bags that we are happy to show you first.
        </p>
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((product) => (
            <li key={product.slug}>
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link
            href="/shop"
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            See everything in the collection
          </Link>
        </p>
      </section>
    </div>
  );
}
