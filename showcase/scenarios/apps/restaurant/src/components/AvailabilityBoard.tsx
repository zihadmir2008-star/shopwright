'use client';

import { useState } from 'react';

/**
 * The kitchen board.
 *
 * Staff mark a dish sold out for a service date. The write goes to a route
 * handler that checks the session cookie and the job title, and the row it
 * touches is the availability table — never the dish itself.
 */

export type AvailabilityRow = {
  id: string;
  name: string;
  slug: string;
  status: 'available' | 'sold_out' | 'pre_order_only';
};

const CHOICES: { value: AvailabilityRow['status']; label: string }[] = [
  { value: 'available', label: 'On' },
  { value: 'sold_out', label: 'Sold out' },
  { value: 'pre_order_only', label: 'Pre-order' },
];

export function AvailabilityBoard({
  items,
  serviceDate,
}: {
  items: AvailabilityRow[];
  serviceDate: string;
}) {
  const [rows, setRows] = useState(items);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(itemId: string, status: AvailabilityRow['status']) {
    setBusy(itemId);
    setError(null);
    try {
      const response = await fetch('/api/admin/availability', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ itemId, serviceDate, status }),
      });
      const payload = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.message ?? 'Could not change availability.');
        return;
      }
      setRows((current) =>
        current.map((row) => (row.id === itemId ? { ...row, status } : row)),
      );
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="rest-error mb-3">
          {error}
        </p>
      ) : null}

      <ul>
        {rows.map((row) => (
          <li key={row.id} className="rest-console-row">
            <span className="rest-eyebrow">{row.status.replace('_', ' ')}</span>
            <span className="text-[var(--color-parchment)]">{row.name}</span>
            <span className="flex gap-2">
              {CHOICES.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  disabled={busy === row.id}
                  onClick={() => setStatus(row.id, choice.value)}
                  aria-pressed={row.status === choice.value}
                  className={[
                    'rest-eyebrow border px-2.5 py-1.5 transition-colors duration-500',
                    row.status === choice.value
                      ? 'border-[var(--color-candle)] text-[var(--color-candle)]'
                      : 'border-[var(--color-hairline-strong)] text-[var(--color-parchment-muted)] hover:border-[var(--color-hairline-strong)] hover:text-[var(--color-parchment)]',
                  ].join(' ')}
                >
                  {choice.label}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
