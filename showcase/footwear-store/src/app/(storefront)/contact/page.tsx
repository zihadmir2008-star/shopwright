import type { Metadata } from 'next';
import Link from 'next/link';
import { getCmsPage } from '@/lib/catalog';
import { CmsBodyWithLists } from '@/components/cms-body';
import { ContactForm } from '@/components/contact-form';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Talk to the CAIRN & CO. workshop — real people, real replies.',
};

export default async function ContactPage() {
  const page = await getCmsPage('contact');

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
          <li className="text-ink">Contact</li>
        </ol>
      </nav>

      <header className="mb-10 max-w-3xl">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-accent">Contact</p>
        <h1>{page?.title ?? 'Contact us'}</h1>
        {page?.summary && (
          <p className="mt-4 text-base leading-relaxed text-ink-body">{page.summary}</p>
        )}
      </header>

      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="max-w-3xl">
          {page && <CmsBodyWithLists body={page.body} />}
        </div>

        <aside>
          <div className="rounded-2xl border border-line bg-surface-raised p-6">
            <h2 className="font-display text-lg font-bold text-ink">Send a message</h2>
            <p className="mt-1.5 text-sm text-ink-body">
              We read everything and reply within two working days.
            </p>
            <ContactForm />
          </div>
        </aside>
      </div>
    </div>
  );
}
