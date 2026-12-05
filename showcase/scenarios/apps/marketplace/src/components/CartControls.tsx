'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AddToCartButton({ listingId, disabled }: { listingId: string; disabled?: boolean }) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function add() {
    setState('busy');
    try {
      const response = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId, quantity }),
      });
      const payload = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !payload.ok) {
        setState('error');
        setMessage(payload.message ?? 'Could not add that to your basket.');
        return;
      }
      setState('done');
      router.refresh();
    } catch {
      setState('error');
      setMessage('Network error. Please try again.');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm">
        <span className="mk-eyebrow">Qty</span>
        <input
          type="number"
          min={1}
          max={20}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
          className="mk-field w-20"
        />
      </label>
      <button
        type="button"
        onClick={add}
        disabled={disabled || state === 'busy'}
        className="mk-button mk-button-platform"
      >
        {state === 'busy' ? 'Adding…' : state === 'done' ? 'Added' : 'Add to basket'}
      </button>
      {state === 'error' ? (
        <p className="mk-error" role="alert">
          {message}
        </p>
      ) : null}
      {state === 'done' ? (
        <Link href="/cart" className="text-sm text-[var(--color-platform)] hover:underline">
          Go to the basket
        </Link>
      ) : null}
    </div>
  );
}

export function QuantityControl({
  listingId,
  quantity,
}: {
  listingId: string;
  quantity: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function update(next: number) {
    setBusy(true);
    try {
      await fetch('/api/cart', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ listingId, quantity: next }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={busy || quantity <= 1}
        onClick={() => update(quantity - 1)}
        className="mk-button mk-button-ghost h-8 w-8 px-0"
      >
        −
      </button>
      <span className="mk-ref w-8 text-center">{quantity}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={busy}
        onClick={() => update(quantity + 1)}
        className="mk-button mk-button-ghost h-8 w-8 px-0"
      >
        +
      </button>
    </span>
  );
}
