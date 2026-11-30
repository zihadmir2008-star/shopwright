import type { Metadata } from 'next';
import Link from 'next/link';
import { getFaqs, getCmsPage } from '@/lib/catalog';
import { CmsBodyWithLists } from '@/components/cms-body';

export const metadata: Metadata = {
  title: 'Frequently asked questions',
  description: 'Sizing, shipping, returns and care — answered.',
};

export default async function FaqPage() {
  const [faqs, page] = await Promise.all([getFaqs(), getCmsPage('faq')]);

  const grouped = faqs.reduce<Record<string, typeof faqs>>((acc, faq) => {
    (acc[faq.category] ??= []).push(faq);
    return acc;
  }, {});

  return (
    <div className="container-page py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm font-bold text-ink">
        <ol className="flex items-center gap-2">
          <li>
            <Link href="/" className="text-ink-muted hover:text-accent">
              Home
            </Link>
          </li>
          <li aria-hidden="true" className="text-ink-muted">
            /
          </li>
          <li className="text-ink">FAQ</li>
        </ol>
      </nav>

      <header className="mb-10 max-w-3xl">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-accent">Help</p>
        <h1>{page?.title ?? 'Frequently asked questions'}</h1>
        {page?.summary && (
          <p className="mt-4 text-base leading-relaxed text-ink-body">{page.summary}</p>
        )}
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          {Object.entries(grouped).map(([category, items]) => (
            <section key={category} className="mb-10">
              <h2 className="border-b border-line pb-3 text-lg font-bold text-ink">{category}</h2>
              <dl className="mt-5 space-y-6">
                {items.map((faq) => (
                  <div key={faq.id}>
                    <dt className="font-semibold text-ink">{faq.question}</dt>
                    <dd className="mt-1.5 text-sm leading-relaxed text-ink-body">{faq.answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

          {page && (
            <div className="mt-12 border-t border-line pt-8">
              <CmsBodyWithLists body={page.body} />
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-32 lg:self-start">
          <div className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-base font-bold text-ink">Still stuck?</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-body">
              Write to the workshop. A person answers, usually within two working days.
            </p>
            <Link href="/contact" className="btn btn-primary mt-5 w-full">
              Contact us
            </Link>
            <Link href="/size-guide" className="btn btn-secondary mt-3 w-full">
              Size guide
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
