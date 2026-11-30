'use client';

import { useActionState } from 'react';
import { saveProductAction, type AdminState } from '@/app/actions/admin';

const initialState: AdminState = { ok: false };

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string;
  categoryId: string | null;
  basePrice: number;
  compareAt: number | null;
  status: string;
  isFeatured: boolean;
  isNewArrival: boolean;
};

export function ProductForm({
  product,
  categories,
}: {
  product?: ProductFormValues;
  categories: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(saveProductAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-2">
      {product?.id && <input type="hidden" name="id" value={product.id} />}

      <div className="sm:col-span-2">
        <label htmlFor="name" className="field-label">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          defaultValue={product?.name ?? ''}
          className="field-input"
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>

      <div>
        <label htmlFor="slug" className="field-label">
          Slug
        </label>
        <input
          id="slug"
          name="slug"
          required
          defaultValue={product?.slug ?? ''}
          className="field-input font-mono"
          aria-invalid={Boolean(errors.slug)}
        />
        {errors.slug && <span className="field-error">{errors.slug}</span>}
      </div>

      <div>
        <label htmlFor="categoryId" className="field-label">
          Category
        </label>
        <select
          id="categoryId"
          name="categoryId"
          defaultValue={product?.categoryId ?? ''}
          className="field-input"
        >
          <option value="">Uncategorised</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="subtitle" className="field-label">
          Subtitle
        </label>
        <input
          id="subtitle"
          name="subtitle"
          defaultValue={product?.subtitle ?? ''}
          className="field-input"
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="description" className="field-label">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          required
          rows={6}
          defaultValue={product?.description ?? ''}
          className="field-input h-auto py-3"
          aria-invalid={Boolean(errors.description)}
        />
        {errors.description && <span className="field-error">{errors.description}</span>}
      </div>

      <div>
        <label htmlFor="basePrice" className="field-label">
          Price (cents)
        </label>
        <input
          id="basePrice"
          name="basePrice"
          type="number"
          min={0}
          required
          defaultValue={product?.basePrice ?? 0}
          className="field-input"
          aria-invalid={Boolean(errors.basePrice)}
        />
        {errors.basePrice && <span className="field-error">{errors.basePrice}</span>}
      </div>

      <div>
        <label htmlFor="compareAt" className="field-label">
          Compare-at price (cents)
        </label>
        <input
          id="compareAt"
          name="compareAt"
          type="number"
          min={0}
          defaultValue={product?.compareAt ?? ''}
          className="field-input"
        />
      </div>

      <div>
        <label htmlFor="status" className="field-label">
          Status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={product?.status ?? 'draft'}
          className="field-input"
        >
          {['draft', 'active', 'archived'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end gap-5 pb-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            name="isFeatured"
            defaultChecked={product?.isFeatured ?? false}
            className="h-4 w-4 accent-[#b45309]"
          />
          Featured
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            name="isNewArrival"
            defaultChecked={product?.isNewArrival ?? false}
            className="h-4 w-4 accent-[#b45309]"
          />
          New arrival
        </label>
      </div>

      {state.message && (
        <p
          role="status"
          className={`text-sm font-semibold sm:col-span-2 ${
            state.ok ? 'text-success' : 'text-danger'
          }`}
        >
          {state.message}
        </p>
      )}

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? 'Saving…' : product?.id ? 'Save product' : 'Create product'}
        </button>
      </div>
    </form>
  );
}
