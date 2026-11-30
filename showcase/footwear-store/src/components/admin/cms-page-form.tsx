'use client';

import { useActionState } from 'react';
import { saveCmsPageAction, type AdminState } from '@/app/actions/admin';

const initialState: AdminState = { ok: false };

export type CmsPageValues = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  status: string;
};

export function CmsPageForm({ page }: { page: CmsPageValues }) {
  const [state, formAction, pending] = useActionState(saveCmsPageAction, initialState);
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-4 grid gap-3">
      <input type="hidden" name="id" value={page.id} />
      <div>
        <label htmlFor={`title-${page.id}`} className="field-label">
          Title
        </label>
        <input
          id={`title-${page.id}`}
          name="title"
          defaultValue={page.title}
          required
          className="field-input"
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title && <span className="field-error">{errors.title}</span>}
      </div>
      <div>
        <label htmlFor={`summary-${page.id}`} className="field-label">
          Summary
        </label>
        <input
          id={`summary-${page.id}`}
          name="summary"
          defaultValue={page.summary ?? ''}
          className="field-input"
        />
      </div>
      <div>
        <label htmlFor={`body-${page.id}`} className="field-label">
          Body
          <span className="ml-2 font-normal text-ink-muted">
            Use &quot;## &quot; for headings and blank lines between paragraphs.
          </span>
        </label>
        <textarea
          id={`body-${page.id}`}
          name="body"
          defaultValue={page.body}
          rows={10}
          required
          className="field-input h-auto py-3 font-mono text-xs"
          aria-invalid={Boolean(errors.body)}
        />
        {errors.body && <span className="field-error">{errors.body}</span>}
      </div>
      <div>
        <label htmlFor={`status-${page.id}`} className="field-label">
          Status
        </label>
        <select
          id={`status-${page.id}`}
          name="status"
          defaultValue={page.status}
          className="field-input"
        >
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>
      <div>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? 'Saving…' : 'Save page'}
        </button>
      </div>

      {state.message && (
        <p
          role="status"
          className={`text-sm font-semibold ${state.ok ? 'text-success' : 'text-danger'}`}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
