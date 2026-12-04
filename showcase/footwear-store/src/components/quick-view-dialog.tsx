'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { formatMoney } from '@/lib/money';
import { addToCartAction, type ActionState } from '@/app/actions/cart';

export type QuickViewProduct = {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  basePrice: number;
  compareAt: number | null;
  imageUrl: string;
  imageAlt: string;
  colourNames: string[];
  sizes: string[];
  availableSizes: string[];
  variants: {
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

export function QuickViewDialog({
  product,
  open,
  onClose,
}: {
  product: QuickViewProduct;
  open: boolean;
  onClose: () => void;
}) {
  const [colour, setColour] = useState(product.colourNames[0] ?? '');
  const [size, setSize] = useState<string>('');
  const [state, setState] = useState<ActionState>({ ok: false });
  const [pending, startTransition] = useTransition();

  const colourVariants = useMemo(
    () => product.variants.filter((v) => v.colorName === colour),
    [product.variants, colour],
  );
  const sizes = useMemo(
    () => [...new Set(colourVariants.map((v) => v.sizeLabel))].sort((a, b) => Number(a) - Number(b)),
    [colourVariants],
  );
  const selected = colourVariants.find((v) => v.sizeLabel === size) ?? null;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button
        type="button"
        aria-label="Close quick view"
        onClick={onClose}
        className="absolute inset-0 bg-ink/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view: ${product.name}`}
        className="relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-surface-raised shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">{product.name}</h2>
            {product.subtitle && <p className="text-sm text-ink-muted">{product.subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-pill text-ink hover:bg-surface-sunken"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="grid gap-6 p-5 sm:grid-cols-2">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-surface">
            <Image
              src={product.imageUrl}
              alt={product.imageAlt}
              fill
              sizes="(max-width: 640px) 90vw, 320px"
              className="object-contain p-6"
            />
          </div>

          <form
            action={(formData) => {
              if (!selected) {
                setState({ ok: false, message: 'Choose a size first.' });
                return;
              }
              startTransition(async () => {
                const next = await addToCartAction({ ok: false }, formData);
                setState(next);
                if (next.ok) onClose();
              });
            }}
            className="flex flex-col gap-4"
          >
            <p className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-ink">
                {formatMoney(selected?.price ?? product.basePrice)}
              </span>
              {(() => {
                const original = selected?.compareAt ?? product.compareAt;
                const current = selected?.price ?? product.basePrice;
                if (original && original > current) {
                  return (
                    <span className="text-sm text-ink-muted line-through">{formatMoney(original)}</span>
                  );
                }
                return null;
              })()}
            </p>

            <fieldset>
              <legend className="field-label">Colour — {colour}</legend>
              <div className="flex flex-wrap gap-2">
                {product.colourNames.map((c) => {
                  const hex = product.variants.find((v) => v.colorName === c)?.colorHex ?? '#ccc';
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
                      aria-label={c}
                      title={c}
                      className={`h-9 w-9 rounded-pill border-2 transition-transform ${
                        colour === c ? 'border-ink scale-110' : 'border-line'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="field-label">Size</legend>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => {
                  const variant = colourVariants.find((v) => v.sizeLabel === s);
                  const soldOut = !variant || variant.available <= 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={soldOut}
                      onClick={() => setSize(s)}
                      aria-pressed={size === s}
                      className={`h-10 min-w-12 rounded-pill border px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:text-ink-muted disabled:line-through ${
                        size === s ? 'border-ink bg-ink text-ink-inverse' : 'border-line text-ink hover:border-ink'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                <Link href="/size-guide" className="underline underline-offset-2 hover:text-accent">
                  Size guide
                </Link>
              </p>
            </fieldset>

            <input type="hidden" name="variantId" value={selected?.id ?? ''} />
            <input type="hidden" name="quantity" value="1" />

            <button
              type="submit"
              disabled={pending || !selected}
              className="btn btn-primary btn-lg w-full"
            >
              {pending ? 'Adding…' : selected ? 'Add to bag' : 'Choose a size'}
            </button>

            {state.message && (
              <p
                role="status"
                className={`text-sm font-semibold ${state.ok ? 'text-success' : 'text-danger'}`}
              >
                {state.message}
              </p>
            )}

            <Link
              href={`/product/${product.slug}`}
              onClick={onClose}
              className="text-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-accent"
            >
              See full details
            </Link>
          </form>
        </div>
      </div>
    </div>
  );
}
