'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { formatMoney } from '@/lib/money';
import { addToCartAction, type ActionState } from '@/app/actions/cart';

export type PurchaseVariant = {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string;
  sizeLabel: string;
  sizeSort: number;
  price: number;
  compareAt: number | null;
  available: number;
};

export function ProductPurchasePanel({
  productId,
  productSlug,
  productName,
  basePrice,
  compareAt,
  variants,
}: {
  productId: string;
  productSlug: string;
  productName: string;
  basePrice: number;
  compareAt: number | null;
  variants: PurchaseVariant[];
}) {
  const colours = [...new Set(variants.map((v) => v.colorName))];
  const [colour, setColour] = useState(colours[0] ?? '');
  const [size, setSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<ActionState>({ ok: false });
  const [pending, startTransition] = useTransition();

  const colourVariants = variants.filter((v) => v.colorName === colour);
  const sizes = [...new Set(colourVariants.map((v) => v.sizeLabel))].sort(
    (a, b) => Number(a) - Number(b),
  );
  const selected = colourVariants.find((v) => v.sizeLabel === size) ?? null;
  const price = selected?.price ?? basePrice;
  const strike = selected?.compareAt ?? compareAt;
  const maxQuantity = Math.max(1, selected?.available ?? 1);

  return (
    <form
      action={(formData) => {
        if (!selected) {
          setState({ ok: false, message: 'Choose a size before adding this to your bag.' });
          return;
        }
        startTransition(async () => {
          const next = await addToCartAction({ ok: false }, formData);
          setState(next);
        });
      }}
      className="flex flex-col gap-6"
    >
      <p className="flex flex-wrap items-baseline gap-3">
        <span className="font-display text-2xl font-bold text-ink md:text-3xl">
          {formatMoney(price)}
        </span>
        {strike && strike > price && (
          <span className="text-base text-ink-muted line-through">{formatMoney(strike)}</span>
        )}
        {strike && strike > price && (
          <span className="badge-discount">
            -{Math.round(((strike - price) / strike) * 100)}%
          </span>
        )}
      </p>

      {/* Colour ------------------------------------------------------------- */}
      <fieldset>
        <legend className="field-label">
          Colour — <span className="font-normal text-ink-muted">{colour}</span>
        </legend>
        <div className="flex flex-wrap gap-2.5">
          {colours.map((c) => {
            const hex = variants.find((v) => v.colorName === c)?.colorHex ?? '#d6d3d1';
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColour(c);
                  setSize('');
                  setState({ ok: false });
                }}
                aria-pressed={colour === c}
                aria-label={`Colour ${c}`}
                title={c}
                className={`h-10 w-10 rounded-pill border-2 transition-transform ${
                  colour === c ? 'scale-110 border-ink' : 'border-line'
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </fieldset>

      {/* Size --------------------------------------------------------------- */}
      <fieldset>
        <legend className="field-label">
          Size{' '}
          {selected ? (
            <span className="font-normal text-ink-muted">
              — {selected.available} in stock
            </span>
          ) : (
            <span className="font-normal text-ink-muted">— required</span>
          )}
        </legend>
        <div className="flex flex-wrap gap-2">
          {sizes.map((s) => {
            const variant = colourVariants.find((v) => v.sizeLabel === s);
            const soldOut = !variant || variant.available <= 0;
            return (
              <button
                key={s}
                type="button"
                disabled={soldOut}
                onClick={() => {
                  setSize(s);
                  setState({ ok: false });
                  setQuantity(1);
                }}
                aria-pressed={size === s}
                className={`h-11 min-w-12 rounded-pill border px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:text-ink-muted disabled:line-through ${
                  size === s
                    ? 'border-ink bg-ink text-ink-inverse'
                    : 'border-line text-ink hover:border-ink'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-xs text-ink-muted">
          Not sure?{' '}
          <Link href="/size-guide" className="underline underline-offset-2 hover:text-accent">
            Read the size guide
          </Link>
        </p>
      </fieldset>

      {/* Quantity + add ------------------------------------------------------ */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex h-10 items-center rounded-pill bg-surface-sunken">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
            className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-raised disabled:opacity-40"
          >
            −
          </button>
          <span className="w-8 text-center text-sm font-semibold text-ink" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
            disabled={!selected || quantity >= maxQuantity}
            aria-label="Increase quantity"
            className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-raised disabled:opacity-40"
          >
            +
          </button>
        </div>

        <input type="hidden" name="variantId" value={selected?.id ?? ''} />
        <input type="hidden" name="quantity" value={quantity} />

        <button
          type="submit"
          disabled={pending || !selected}
          className="btn btn-primary min-w-[200px] flex-1 sm:flex-none"
        >
          {pending ? 'Adding…' : selected ? 'Add to cart' : 'Choose a size'}
        </button>
      </div>

      {state.message && (
        <p
          role="status"
          className={`text-sm font-semibold ${state.ok ? 'text-success' : 'text-danger'}`}
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-5 text-xs text-ink-muted">
        <span>SKU: {selected?.sku ?? '—'}</span>
        <a href="/shipping-policy" className="underline underline-offset-2 hover:text-accent">
          Free shipping over $150
        </a>
        <a href="/returns-policy" className="underline underline-offset-2 hover:text-accent">
          30-day returns
        </a>
      </div>

      <p className="sr-only" aria-live="polite">
        {selected
          ? `${productName}, ${selected.colorName}, size ${selected.sizeLabel}, ${formatMoney(price)}`
          : `${productName}: select a colour and size`}
      </p>
      <span className="sr-only">{productId}</span>
      <span className="sr-only">{productSlug}</span>
    </form>
  );
}
