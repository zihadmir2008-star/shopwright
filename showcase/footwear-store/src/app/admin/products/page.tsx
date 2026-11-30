import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { formatMoney } from '@/lib/money';
import { archiveProductAction } from '@/app/actions/admin';

export const metadata: Metadata = { title: 'Products' };

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireStaff('products.read');
  const { role, ctx } = dbContextFor(session);
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim() : '';
  const status = typeof params.status === 'string' ? params.status : '';

  const products = await query<{
    id: string;
    slug: string;
    name: string;
    categoryName: string | null;
    basePrice: number;
    compareAt: number | null;
    status: string;
    isFeatured: boolean;
    isNewArrival: boolean;
    variantCount: number;
    stock: number;
  }>(
    role,
    `SELECT p.id, p.slug, p.name, c.name AS "categoryName", p.base_price AS "basePrice",
            p.compare_at AS "compareAt", p.status, p.is_featured AS "isFeatured",
            p.is_new_arrival AS "isNewArrival",
            (SELECT COUNT(*)::int FROM product_variants v WHERE v.product_id = p.id) AS "variantCount",
            (SELECT COALESCE(SUM(i.on_hand - i.reserved),0)::int FROM inventory i
               JOIN product_variants v2 ON v2.id = i.variant_id WHERE v2.product_id = p.id) AS stock
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE ($1 = '' OR p.name ILIKE '%' || $1 || '%' OR p.slug ILIKE '%' || $1 || '%')
        AND ($2 = '' OR p.status = $2::product_status)
      ORDER BY p.name LIMIT 100`,
    [q, status],
    ctx,
  );

  const canWrite = session.permissions.includes('products.write');

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Products</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {products.length} product{products.length === 1 ? '' : 's'}
          </p>
        </div>
        <form method="get" className="flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">
            Search products
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search name or slug"
            className="field-input w-56"
          />
          <select name="status" defaultValue={status} className="field-input">
            <option value="">All statuses</option>
            {['draft', 'active', 'archived'].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-secondary">
            Filter
          </button>
        </form>
      </header>

      <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised">
        <table className="w-full min-w-[860px] text-left text-sm">
          <caption className="sr-only">Products</caption>
          <thead className="border-b border-line bg-surface-sunken">
            <tr>
              {['Product', 'Category', 'Price', 'Variants', 'Stock', 'Flags', 'Status', ''].map((h) => (
                <th
                  key={h}
                  scope="col"
                  className="px-4 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-ink-muted">
                  No products match that filter.
                </td>
              </tr>
            )}
            {products.map((product) => (
              <tr key={product.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <span className="block font-semibold text-ink">{product.name}</span>
                  <span className="block font-mono text-xs text-ink-muted">/{product.slug}</span>
                </td>
                <td className="px-4 py-3 text-ink-body">{product.categoryName ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold text-ink">{formatMoney(product.basePrice)}</span>
                  {product.compareAt && product.compareAt > product.basePrice && (
                    <span className="ml-2 text-xs text-ink-muted line-through">
                      {formatMoney(product.compareAt)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-ink-body">{product.variantCount}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 text-xs font-bold ${
                      product.stock === 0
                        ? 'bg-danger-soft text-danger'
                        : product.stock < 20
                          ? 'bg-accent-soft text-accent'
                          : 'bg-success-soft text-success'
                    }`}
                  >
                    {product.stock}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">
                  {product.isFeatured ? 'Featured ' : ''}
                  {product.isNewArrival ? 'New' : ''}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-xs font-bold capitalize text-ink">
                    {product.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="text-sm font-semibold text-accent hover:underline"
                  >
                    Edit
                  </Link>
                  {canWrite && product.status !== 'archived' && (
                    <form action={archiveProductAction} className="mt-1">
                      <input type="hidden" name="id" value={product.id} />
                      <button type="submit" className="text-xs font-semibold text-ink-muted hover:text-danger">
                        Archive
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
