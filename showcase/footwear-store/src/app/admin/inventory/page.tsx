import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { adjustInventoryAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Inventory' };

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff('inventory.read');
  const { role, ctx } = dbContextFor(session);
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim() : '';

  const rows = await query<{
    variantId: string;
    sku: string;
    productName: string;
    colorName: string;
    sizeLabel: string;
    onHand: number;
    reserved: number;
    reorderPoint: number;
    lastMovement: string | null;
  }>(
    role,
    `SELECT v.id AS "variantId", v.sku, p.name AS "productName",
            v.color_name AS "colorName", v.size_label AS "sizeLabel",
            i.on_hand AS "onHand", i.reserved AS "reserved", i.reorder_point AS "reorderPoint",
            (SELECT to_char(m.created_at, 'YYYY-MM-DD HH24:MI') FROM inventory_movements m
              WHERE m.variant_id = v.id ORDER BY m.created_at DESC LIMIT 1) AS "lastMovement"
       FROM inventory i
       JOIN product_variants v ON v.id = i.variant_id
       JOIN products p ON p.id = v.product_id
      WHERE ($1 = '' OR p.name ILIKE '%' || $1 || '%' OR v.sku ILIKE '%' || $1 || '%')
      ORDER BY p.name, v.color_name, v.size_sort
      LIMIT 200`,
    [q],
    ctx,
  );

  const lowStock = rows.filter((r) => r.onHand - r.reserved <= r.reorderPoint).length;
  const canWrite = session.permissions.includes('inventory.write');

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Inventory</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {rows.length} variant{rows.length === 1 ? '' : 's'} · {lowStock} at or below the reorder
            point
          </p>
        </div>
        <form method="get" className="flex gap-2">
          <label htmlFor="q" className="sr-only">
            Search inventory
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search product or SKU"
            className="field-input w-64"
          />
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[860px] text-left text-sm">
          <caption className="sr-only">Stock levels by variant</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['SKU', 'Product', 'Colour', 'Size', 'On hand', 'Reserved', 'Available', 'Last movement'].map(
                (h) => (
                  <th
                    key={h}
                    scope="col"
                    className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-ink-muted">
                  No variants match that search.
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const available = row.onHand - row.reserved;
              const low = available <= row.reorderPoint;
              return (
                <tr key={row.variantId} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted">{row.sku}</td>
                  <td className="px-4 py-3 font-semibold text-ink">{row.productName}</td>
                  <td className="px-4 py-3 text-ink-body">{row.colorName}</td>
                  <td className="px-4 py-3 text-ink-body">{row.sizeLabel}</td>
                  <td className="px-4 py-3 text-ink-body">{row.onHand}</td>
                  <td className="px-4 py-3 text-ink-body">{row.reserved}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${
                        low ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'
                      }`}
                    >
                      {available}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {row.lastMovement ?? '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canWrite && rows.length > 0 && (
        <section className="mt-6 rounded-2xl border border-line bg-surface-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Adjust stock</h2>
          <p className="mt-1 text-sm text-ink-body">
            Every adjustment writes an inventory movement and an audit entry.
          </p>
          <form action={adjustInventoryAction} className="mt-4 grid gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="variantId" className="field-label">
                Variant
              </label>
              <select id="variantId" name="variantId" required className="field-input">
                {rows.map((row) => (
                  <option key={row.variantId} value={row.variantId}>
                    {row.sku} — {row.productName} ({row.colorName}, {row.sizeLabel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="delta" className="field-label">
                Change
              </label>
              <input
                id="delta"
                name="delta"
                type="number"
                required
                placeholder="e.g. 12 or -3"
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="reason" className="field-label">
                Reason
              </label>
              <select id="reason" name="reason" defaultValue="restock" className="field-input">
                {['restock', 'return', 'adjustment', 'damage', 'sale', 'reservation'].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="note" className="field-label">
                Note
              </label>
              <input id="note" name="note" className="field-input" placeholder="Optional" />
            </div>
            <div className="sm:col-span-4">
              <button type="submit" className="btn btn-primary">
                Apply adjustment
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
