import Link from 'next/link';

/**
 * The storefront header.
 *
 * It is sticky, so the page reserves the same height at the top of `<main>`
 * and nothing is ever hidden behind it.
 */

const NAVIGATION = [
  { href: '/shop', label: 'Shop' },
  { href: '/account', label: 'Account' },
  { href: '/contact', label: 'Contact' },
];

function BagIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" strokeLinecap="round" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-[var(--sw-z-default)] border-b border-black/10 bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-[var(--sw-header-height)] max-w-6xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-heading text-lg tracking-tight"
        >
          Aurelia Leatherworks
        </Link>
        <nav aria-label="Primary">
          <ul className="flex items-center gap-1">
            {NAVIGATION.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-md px-3 text-sm underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/cart"
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-black/15 px-3 text-sm"
              >
                <BagIcon />
                <span>Bag</span>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
