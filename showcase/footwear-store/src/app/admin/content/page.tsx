import type { Metadata } from 'next';
import { requireStaff, dbContextFor } from '@/lib/auth';
import { query } from '@/db/client';
import { saveCmsPageAction } from '@/app/actions/admin';
import { CmsPageForm } from '@/components/admin/cms-page-form';

export const metadata: Metadata = { title: 'Pages & FAQs' };

export default async function AdminContentPage() {
  const session = await requireStaff('content.write');
  const { role, ctx } = dbContextFor(session);

  const [pages, faqs] = await Promise.all([
    query<{
      id: string;
      slug: string;
      title: string;
      summary: string | null;
      body: string;
      status: string;
      updatedAt: string;
    }>(
      role,
      `SELECT id, slug, title, summary, body, status,
              to_char(updated_at, 'YYYY-MM-DD HH24:MI') AS "updatedAt"
         FROM cms_pages ORDER BY title`,
      [],
      ctx,
    ),
    query<{ id: string; category: string; question: string; answer: string; sortOrder: number }>(
      role,
      `SELECT id, category, question, answer, sort_order AS "sortOrder" FROM faqs ORDER BY sort_order`,
      [],
      ctx,
    ),
  ]);

  const first = pages[0];

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Pages &amp; FAQs</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {pages.length} content pages · {faqs.length} FAQ entries
        </p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <nav aria-label="Content pages" className="xl:sticky xl:top-8 xl:self-start">
          <ul className="space-y-1">
            {pages.map((page) => (
              <li key={page.id}>
                <a
                  href={`#page-${page.id}`}
                  className="block rounded-pill px-3 py-2 text-sm font-semibold text-ink hover:bg-surface-sunken"
                >
                  {page.title}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-surface-sunken p-3 text-xs text-ink-muted">
            {faqs.length} FAQ entries are listed below the pages and edited the same way.
          </p>
        </nav>

        <div className="space-y-6">
          {pages.map((page) => (
            <section
              key={page.id}
              id={`page-${page.id}`}
              className="scroll-mt-6 rounded-2xl border border-line bg-surface-raised p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-ink">{page.title}</h2>
                <span className="rounded-pill bg-surface-sunken px-2.5 py-0.5 text-xs font-bold capitalize text-ink">
                  {page.status}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-ink-muted">/{page.slug}</p>
              {page.summary && <p className="mt-3 text-sm text-ink-body">{page.summary}</p>}

              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-accent">
                  Edit this page
                </summary>
                <CmsPageForm page={page} />
              </details>
            </section>
          ))}

          <section className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-lg font-bold text-ink">FAQ entries</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <caption className="sr-only">FAQ entries</caption>
                <thead className="border-b border-line bg-surface-sunken">
                  <tr>
                    {['Category', 'Question', 'Answer'].map((h) => (
                      <th
                        key={h}
                        scope="col"
                        className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-ink-muted"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {faqs.map((faq) => (
                    <tr key={faq.id} className="border-b border-line last:border-0">
                      <td className="px-3 py-3 text-xs capitalize text-ink-body">{faq.category}</td>
                      <td className="px-3 py-3 font-semibold text-ink">{faq.question}</td>
                      <td className="px-3 py-3 text-ink-body">{faq.answer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
