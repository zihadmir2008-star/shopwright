'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useTransition } from 'react';
import { formatMoney } from '@/lib/money';
import { removeCartItemAction, updateCartItemAction, type ActionState } from '@/app/actions/cart';
import type { CartLine } from '@/lib/cart';

function toFormData(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.append(key, value);
  return data;
}

export function CartLines({ lines }: { lines: CartLine[] }) {
  const [, startTransition] = useTransition();

  return (
    <ul className="space-y-3">
      {lines.map((line) => (
        <li
          key={line.id}
          className="flex gap-3 rounded-2xl border border-line bg-surface-raised p-3"
        >
          <Link
            href={`/product/${line.productSlug}`}
            className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface"
          >
            <Image
              src={line.imageUrl}
              alt={`${line.productName} in ${line.colorName}, size ${line.sizeLabel}`}
              fill
              sizes="96px"
              className="object-contain p-2"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold text-ink">
              <Link href={`/product/${line.productSlug}`} className="hover:text-accent">
                {line.productName}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {line.colorName} · Size {line.sizeLabel}
            </p>

            {line.available <= 3 && line.available > 0 && (
              <p className="mt-1 text-xs font-semibold text-accent">
                Only {line.available} left in this size
              </p>
            )}
            {line.available <= 0 && (
              <p className="mt-1 text-xs font-semibold text-danger">
                This size has sold out — remove it to continue
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex h-9 items-center rounded-pill bg-surface-sunken">
                <button
                  type="button"
                  aria-label={`Decrease quantity of ${line.productName}`}
                  disabled={line.quantity <= 1}
                  onClick={() =>
                    startTransition(async () => {
                      await updateCartItemAction(
                        { ok: false },
                        toFormData({ itemId: line.id, quantity: String(line.quantity - 1) }),
                      );
                    })
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-raised disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-semibold text-ink" aria-live="polite">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Increase quantity of ${line.productName}`}
                  disabled={line.quantity >= line.maxQuantity}
                  onClick={() =>
                    startTransition(async () => {
                      await updateCartItemAction(
                        { ok: false },
                        toFormData({ itemId: line.id, quantity: String(line.quantity + 1) }),
                      );
                    })
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-raised disabled:opacity-40"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-4">
                <p className="font-semibold text-ink">{formatMoney(line.lineTotal)}</p>
                <button
                  type="button"
                  onClick={() =>
                    startTransition(async () => {
                      await removeCartItemAction(
                        { ok: false },
                        toFormData({ itemId: line.id }),
                      );
                    })
                  }
                  className="text-xs font-semibold text-ink-muted underline underline-offset-2 hover:text-danger"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export type { ActionState };
