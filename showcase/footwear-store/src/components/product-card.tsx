'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatMoney, discountPercent } from '@/lib/money';
import { QuickViewDialog } from './quick-view-dialog';

export type CardProduct = {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  basePrice: number;
  compareAt: number | null;
  imageUrl: string;
  imageAlt: string;
  ratingAvg: number;
  ratingCount: number;
  colourNames: string[];
  sizes: string[];
  availableSizes: string[];
  variants?: {
    id: string;
    sku: string;
    colorName: string;
    colorHex: string;
    sizeLabel: string;
    sizeSort: number;
    price: number;
    compareAt: number | null;
    available: number;
  }[];
};

export function ProductCard({ product }: { product: CardProduct }) {
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const percent = discountPercent(product.compareAt ?? 0, product.basePrice);
  const inStock = product.availableSizes.length > 0;

  return (
    <>
      <article className="group relative flex flex-col">
        <div className="relative aspect-square overflow-hidden bg-surface-raised">
          <Link
            href={`/product/${product.slug}`}
            className="relative block h-full w-full"
            aria-label={`${product.name}${product.subtitle ? `, ${product.subtitle}` : ''}`}
          >
            <Image
              src={product.imageUrl}
              alt={product.imageAlt}
              fill
              sizes="(max-width: 480px) 45vw, (max-width: 1024px) 30vw, 240px"
              className="object-contain p-6 transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]"
            />
          </Link>

          {percent > 0 && (
            <span className="badge-discount absolute left-3 top-3 z-10">-{percent}%</span>
          )}

          {/* Hover tools — the reference's dark Quick View bar ------------- */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 translate-y-full opacity-0 transition-all duration-300 ease-[var(--ease-out-soft)] group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 focus-within:pointer-events-auto focus-within:translate-y-0 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setQuickViewOpen(true)}
              className="flex h-[34px] w-full items-center justify-center bg-deep text-[13px] font-bold text-ink-inverse transition-colors hover:bg-deep-soft"
            >
              Quick View
            </button>
          </div>
        </div>

        <div className="px-1 pt-4">
          <h3 className="text-[15px] font-normal leading-snug text-ink">
            <Link href={`/product/${product.slug}`} className="hover:text-accent">
              {product.name}
            </Link>
          </h3>

          {product.ratingCount > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
              <span aria-hidden="true" className="tracking-tight text-accent-bright">
                {'★★★★★'.slice(0, Math.round(product.ratingAvg))}
              </span>
              <span>
                {product.ratingAvg.toFixed(1)} ({product.ratingCount})
              </span>
            </p>
          )}

          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-[15px] font-bold text-ink">{formatMoney(product.basePrice)}</span>
            {product.compareAt && product.compareAt > product.basePrice && (
              <span className="text-[13px] text-ink-muted line-through">
                {formatMoney(product.compareAt)}
              </span>
            )}
          </p>

          {!inStock && (
            <p className="mt-1 text-xs font-semibold text-danger">Sold out — join the waitlist</p>
          )}
        </div>
      </article>

      <QuickViewDialog
        product={{ ...product, variants: product.variants ?? [] }}
        open={quickViewOpen}
        onClose={() => setQuickViewOpen(false)}
      />
    </>
  );
}

/** Small star rating used in cards and detail panels. */
export function Stars({ value, count }: { value: number; count?: number }) {
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
      <span aria-hidden="true" className="tracking-tight text-accent-bright">
        {'★★★★★'.slice(0, rounded)}
        {'☆☆☆☆☆'.slice(0, 5 - rounded)}
      </span>
      <span className="sr-only">{value.toFixed(1)} out of 5 stars</span>
      {count !== undefined && <span aria-hidden="true">({count})</span>}
    </span>
  );
}

/** Used by the client cards to know whether the browser prefers reduced motion. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}
