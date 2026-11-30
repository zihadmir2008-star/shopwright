'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '@/lib/money';

export type NavCategory = { slug: string; name: string; count: number };

export function HeaderNav({
  categories,
  cartCount,
  cartTotal,
  isStaff,
}: {
  categories: NavCategory[];
  cartCount: number;
  cartTotal: number;
  isStaff: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  return (
    <>
      {/* Right-hand utilities ------------------------------------------------ */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          aria-expanded={searchOpen}
          aria-controls="site-search"
          aria-label={searchOpen ? 'Close search' : 'Open search'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-sunken"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" strokeLinecap="round" />
          </svg>
        </button>

        <Link
          href="/wishlist"
          className="hidden h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-sunken sm:inline-flex"
          aria-label="Wishlist"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M12 20s-7-4.4-7-9.3A3.7 3.7 0 0 1 12 8a3.7 3.7 0 0 1 7 2.7c0 4.9-7 9.3-7 9.3Z" strokeLinejoin="round" />
          </svg>
        </Link>

        <Link
          href="/account"
          className="hidden h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-sunken sm:inline-flex"
          aria-label="Your account"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.6" />
            <path d="M4.8 20a7.2 7.2 0 0 1 14.4 0" strokeLinecap="round" />
          </svg>
        </Link>

        {isStaff && (
          <Link
            href="/admin"
            className="hidden rounded-pill border border-line px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ink transition-colors hover:border-ink lg:inline-flex"
          >
            Admin
          </Link>
        )}

        <Link
          href="/cart"
          className="ml-1 inline-flex items-center gap-2 rounded-pill border border-line px-3 py-2 text-sm font-bold text-ink transition-colors hover:border-ink"
          aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}, ${formatMoney(cartTotal)}`}
        >
          <span className="hidden sm:inline">{formatMoney(cartTotal)}</span>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M5 7h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 7Z" strokeLinejoin="round" />
            <path d="M9 7a3 3 0 0 1 6 0" strokeLinecap="round" />
          </svg>
          {cartCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-pill bg-accent px-1 text-[11px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink transition-colors hover:bg-surface-sunken lg:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Search panel -------------------------------------------------------- */}
      {searchOpen && (
        <div id="site-search" className="absolute inset-x-0 top-full z-40 border-b border-line bg-surface-raised shadow-sm">
          <form
            action="/search"
            className="container-page flex items-center gap-3 py-4"
            role="search"
            onSubmit={() => setSearchOpen(false)}
          >
            <label htmlFor="q" className="sr-only">
              Search products
            </label>
            <input
              ref={searchRef}
              id="q"
              name="q"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for a model, a colour, a material…"
              className="field-input flex-1"
            />
            <button type="submit" className="btn btn-primary">
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile drawer ------------------------------------------------------ */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-ink/40"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="absolute inset-y-0 left-0 flex w-[min(21rem,85vw)] flex-col overflow-y-auto bg-surface-raised shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="font-display text-lg font-bold tracking-[0.18em] text-ink">
                MENU
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-ink hover:bg-surface-sunken"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <nav className="px-5 py-4" aria-label="Mobile">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">
                Shop
              </p>
              <ul className="mb-5 space-y-1">
                <li>
                  <Link
                    href="/shop"
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-pill px-3 py-2 font-semibold text-ink hover:bg-surface-sunken"
                  >
                    All products
                  </Link>
                </li>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/category/${c.slug}`}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center justify-between rounded-pill px-3 py-2 font-semibold text-ink hover:bg-surface-sunken"
                    >
                      {c.name}
                      <span className="text-xs font-normal text-ink-muted">{c.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-ink-muted">
                Account
              </p>
              <ul className="space-y-1">
                {[
                  { href: '/account', label: 'Your account' },
                  { href: '/account/orders', label: 'Order history' },
                  { href: '/wishlist', label: 'Wishlist' },
                  { href: '/login', label: 'Sign in' },
                ].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-pill px-3 py-2 font-semibold text-ink hover:bg-surface-sunken"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
                {isStaff && (
                  <li>
                    <Link
                      href="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-pill px-3 py-2 font-semibold text-accent hover:bg-surface-sunken"
                    >
                      Admin dashboard
                    </Link>
                  </li>
                )}
              </ul>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}
