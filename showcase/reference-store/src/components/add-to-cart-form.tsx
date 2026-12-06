'use client';

import { useState } from 'react';

import { QuantityStepper } from '@/components/quantity-stepper';
import type { CatalogueVariant } from '@/lib/catalogue';

export type AddToCartFormProps = {
  variants: readonly CatalogueVariant[];
};

/**
 * The add-to-bag form.
 *
 * It posts a variant and a quantity to the cart route. It never posts a
 * price: the server looks the price up and re-prices the cart on every read.
 */
export function AddToCartForm({ variants }: AddToCartFormProps) {
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);

  if (variants.length === 0) {
    return (
      <p className="text-sm text-black/70">
        This piece is between batches right now. Leave your email on the contact page and we will tell
        you when it is back.
      </p>
    );
  }

  return (
    <form method="post" action="/api/cart" className="space-y-5">
      <input type="hidden" name="intent" value="add" />
      <fieldset>
        <legend className="text-sm font-semibold">Finish</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {variants.map((variant) => (
            <label
              key={variant.id}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-black/20 px-3 text-sm"
            >
              <input
                type="radio"
                name="variantId"
                value={variant.id}
                checked={variantId === variant.id}
                onChange={() => setVariantId(variant.id)}
              />
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border border-black/20"
                style={{ backgroundColor: variant.hex }}
              />
              {variant.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <label htmlFor="quantity" className="block text-sm font-semibold">
          Quantity
        </label>
        <QuantityStepper
          id="quantity"
          name="quantity"
          value={quantity}
          min={1}
          max={10}
          onChange={setQuantity}
        />
      </div>
      <button
        type="submit"
        className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-6 text-sm font-semibold text-white"
      >
        Add to bag
      </button>
    </form>
  );
}
