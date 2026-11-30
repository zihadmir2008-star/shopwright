import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCmsPage } from '@/lib/catalog';
import { CmsBodyWithLists } from './cms-body';

export async function CmsPage({
  slug,
  eyebrow,
  children,
}: {
  slug: string;
  eyebrow?: string;
  children?: React.ReactNode;
}) {
  const page = await getCmsPage(slug);
  if (!page) notFound();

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
          <li className="text-ink">{page.title}</li>
        </ol>
      </nav>

      <header className="mb-8 max-w-3xl">
        {eyebrow && (
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-accent">{eyebrow}</p>
        )}
        <h1>{page.title}</h1>
        {page.summary && (
          <p className="mt-4 text-base leading-relaxed text-ink-body">{page.summary}</p>
        )}
      </header>

      {children}

      <div className="mt-10 max-w-3xl">
        <CmsBodyWithLists body={page.body} />
      </div>
    </div>
  );
}
