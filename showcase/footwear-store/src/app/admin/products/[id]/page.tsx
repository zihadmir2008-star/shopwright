import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query, queryOne } from '@/db/client';
import { ProductForm, type ProductFormValues } from '@/components/admin/product-form';

export const metadata: Metadata = { title: 'Edit product' };

export default async function AdminProductEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireStaff('products.read');
  const { role, ctx } = dbContextFor(session);
  const { id } = await params;

  const categories = await query<{ id: string; name: string }>(
    role,
    'SELECT id, name FROM categories WHERE is_active ORDER BY sort_order',
    [],
    ctx,
  );

  const product = await queryOne<ProductFormValues & { slug: string }>(
    role,
    `SELECT p.id, p.name, p.slug, p.subtitle, p.description, p.category_id AS "categoryId",
            p.base_price AS "basePrice", p.compare_at AS "compareAt", p.status,
            p.is_featured AS "isFeatured", p.is_new_arrival AS "isNewArrival"
       FROM products p WHERE p.id = $1`,
    [id],
    ctx,
  );

  if (!product) notFound();

  const variants = await query<{
    id: string;
    sku: string;
    colorName: string;
    sizeLabel: string;
    price: number;
    available: number;
  }>(
    role,
    `SELECT v.id, v.sku, v.color_name AS "colorName", v.size_label AS "sizeLabel",
            v.price, GREATEST(COALESCE(i.on_hand,0) - COALESCE(i.reserved,0), 0) AS available
       FROM product_variants v LEFT JOIN inventory i ON i.variant_id = v.id
      WHERE v.product_id = $1 ORDER BY v.color_name, v.size_sort LIMIT 100`,
    [id],
    ctx,
  );

  return (
    <div>
      <Link href="/admin/products" className="text-sm font-semibold text-accent hover:underline">
        ← All products
      </Link>

      <header className="mt-3 mb-6">
        <h1 className="text-2xl font-bold text-ink">{product.name}</h1>
        <p className="mt-1 font-mono text-xs text-ink-muted">/{product.slug}</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="rounded-2xl border border-line bg-surface-raised p-6">
          <h2 className="font-display text-lg font-bold text-ink">Details</h2>
          <ProductForm product={product} categories={categories} />
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-base font-bold text-ink">
              Variants ({variants.length})
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Variants are created with the product seed; stock is adjusted from Inventory.
            </p>
            <ul className="mt-4 max-h-80 space-y-2 overflow-auto">
              {variants.map((variant) => (
                <li
                  key={variant.id}
                  className="flex items-center justify-between gap-3 border-b border-line pb-2 text-xs"
                >
                  <span className="font-mono text-ink-muted">{variant.sku}</span>
                  <span className="text-ink-body">
                    {variant.colorName} · {variant.sizeLabel}
                  </span>
                  <span
                    className={`rounded-pill px-2 py-0.5 font-bold ${
                      variant.available === 0
                        ? 'bg-danger-soft text-danger'
                        : 'bg-success-soft text-success'
                    }`}
                  >
                    {variant.available}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line p-6">
            <h2 className="font-display text-base font-bold text-ink">Permissions</h2>
            <p className="mt-1.5 text-sm text-ink-body">
              Editing needs <span className="font-semibold">products.write</span>. Your role
              {session.permissions.includes('products.write')
                ? ' has it.'
                : ' does not — the save button will be refused by the server.'}
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {session.permissions.map((p) => (
                <li
                  key={p}
                  className="rounded-pill bg-surface-sunken px-2.5 py-1 font-mono text-[10px] text-ink-body"
                >
                  {p}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
