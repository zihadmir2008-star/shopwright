'use client';

import { useActionState } from 'react';
import { saveCouponAction, type AdminState } from '@/app/actions/admin';

const initialState: AdminState = { ok: false };

export function CouponForm() {
  const [state, formAction, pending] = useActionState(saveCouponAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="code" className="field-label">
          Code
        </label>
        <input
          id="code"
          name="code"
          required
          placeholder="SUMMER20"
          className="field-input font-mono uppercase"
          aria-invalid={Boolean(errors.code)}
        />
        {errors.code && <span className="field-error">{errors.code}</span>}
      </div>
      <div>
        <label htmlFor="description" className="field-label">
          Description
        </label>
        <input id="description" name="description" className="field-input" />
      </div>
      <div>
        <label htmlFor="discountType" className="field-label">
          Type
        </label>
        <select
          id="discountType"
          name="discountType"
          defaultValue="percentage"
          className="field-input"
        >
          <option value="percentage">Percentage</option>
          <option value="fixed_amount">Fixed amount</option>
          <option value="free_shipping">Free shipping</option>
        </select>
      </div>
      <div>
        <label htmlFor="discountValue" className="field-label">
          Value
        </label>
        <input
          id="discountValue"
          name="discountValue"
          type="number"
          min={1}
          required
          defaultValue={10}
          className="field-input"
          aria-invalid={Boolean(errors.discountValue)}
        />
        {errors.discountValue && <span className="field-error">{errors.discountValue}</span>}
      </div>
      <div>
        <label htmlFor="minSubtotal" className="field-label">
          Minimum subtotal (cents)
        </label>
        <input
          id="minSubtotal"
          name="minSubtotal"
          type="number"
          min={0}
          defaultValue={0}
          className="field-input"
        />
      </div>
      <div>
        <label htmlFor="usageLimit" className="field-label">
          Usage limit
        </label>
        <input id="usageLimit" name="usageLimit" type="number" min={1} className="field-input" />
      </div>
      <div>
        <label htmlFor="status" className="field-label">
          Status
        </label>
        <select id="status" name="status" defaultValue="active" className="field-input">
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="expired">Expired</option>
        </select>
      </div>
      <div className="flex items-end">
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? 'Saving…' : 'Create coupon'}
        </button>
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
    </form>
  );
}
