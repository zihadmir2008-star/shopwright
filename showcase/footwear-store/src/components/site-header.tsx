import Link from 'next/link';
import { getCategories } from '@/lib/catalog';
import { HeaderNav } from './header-nav';
import { CairnMark, Wordmark } from './brand';

export async function SiteHeader({
  cartCount,
  cartTotal,
  isStaff,
}: {
  cartCount: number;
  cartTotal: number;
  isStaff: boolean;
}) {
  const categories = await getCategories();

  return (
    <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      {/* Utility bar — mirrors the reference's dark contact strip ----------- */}
      <div className="bg-deep text-ink-inverse">
        <div className="container-page flex h-6 items-center justify-between text-[12px]">
          <div className="flex items-center gap-4">
            <a
              href="mailto:hello@cairn.example"
              className="hidden items-center gap-1.5 transition-opacity hover:opacity-80 sm:inline-flex"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3.5 7 8.5 6 8.5-6" strokeLinecap="round" />
              </svg>
              hello@cairn.example
            </a>
            <a
              href="tel:+15550142222"
              className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-80"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M6 4h3l1.5 4-2 1.5a12 12 0 0 0 6 6L16 13.5 20 15v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4 6.2 2 2 0 0 1 6 4Z" strokeLinejoin="round" />
              </svg>
              +1 555 014 2222
            </a>
          </div>
          <div className="flex items-center gap-3" aria-label="Social links">
            {['Instagram', 'Facebook', 'YouTube', 'Pinterest'].map((name) => (
              <a
                key={name}
                href="/contact"
                className="transition-opacity hover:opacity-70"
                aria-label={name}
              >
                <span className="sr-only">{name}</span>
                <span aria-hidden="true" className="text-[13px]">
                  {name === 'Instagram' ? '◎' : name === 'Facebook' ? 'f' : name === 'YouTube' ? '▶' : 'p'}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Main row ---------------------------------------------------------- */}
      <div className="border-b border-line bg-surface">
        <div className="container-page relative flex h-[62px] items-center justify-between gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="CAIRN and Co. home">
            <CairnMark className="h-9 w-9 text-ink" />
            <span className="hidden sm:block">
              <Wordmark />
            </span>
          </Link>

          {/* Category switcher — the reference's "All Categories" control --- */}
          <div className="hidden items-center gap-6 lg:flex">
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-pill border border-line px-4 py-2 text-sm font-bold text-ink transition-colors hover:border-ink"
            >
              All Categories
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>

            <nav aria-label="Primary">
              <ul className="flex items-center gap-5">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/category/${c.slug}`}
                      className="whitespace-nowrap text-sm font-semibold text-ink transition-colors hover:text-accent"
                    >
                      {c.name}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/collection/new-arrivals"
                    className="whitespace-nowrap text-sm font-semibold text-ink transition-colors hover:text-accent"
                  >
                    New Arrivals
                  </Link>
                </li>
              </ul>
            </nav>
          </div>

          <div className="flex items-center gap-1">
            <HeaderNav
              categories={categories}
              cartCount={cartCount}
              cartTotal={cartTotal}
              isStaff={isStaff}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
