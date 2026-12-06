'use client';

import { useRef } from 'react';

import { Price } from '@/components/price';
import type { CatalogueProduct } from '@/lib/catalogue';

export type QuickViewProps = {
  product: CatalogueProduct;
};

/**
 * The quick view.
 *
 * It uses the native `dialog` element, so the browser handles the focus
 * trap, the backdrop and the Escape key. There is no JavaScript for any of
 * that, and the dialog is still reachable with the keyboard.
 */
export function QuickView({ product }: QuickViewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `quick-view-title-${product.slug}`;

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-4 text-sm"
      >
        Quick view
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="m-auto w-[min(32rem,90vw)] rounded-lg border border-black/10 bg-white p-6 text-left backdrop:bg-black/40"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-heading text-xl">
            {product.name}
          </h2>
          <form method="dialog">
            <button
              type="submit"
              aria-label="Close the quick view"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-black/20"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
              </svg>
            </button>
          </form>
        </div>

        <p className="mt-2 text-sm text-black/70">{product.tagline}</p>
        <p className="mt-4 text-lg font-semibold">
          <Price minor={product.priceMinor} currency={product.currency} />
        </p>
        <p className="mt-4 text-sm text-black/80">{product.description}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={`/product/${product.slug}`}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-5 text-sm font-semibold text-white"
          >
            See the full details
          </a>
          <form method="dialog">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-black/20 px-5 text-sm"
            >
              Close
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
