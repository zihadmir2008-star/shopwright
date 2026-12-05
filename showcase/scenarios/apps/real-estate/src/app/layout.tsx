import type { Metadata } from 'next';
import { Newsreader, Outfit } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const display = Newsreader({
  variable: '--font-newsreader',
  subsets: ['latin'],
  display: 'swap',
});

const body = Outfit({
  variable: '--font-outfit',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3105'),
  title: {
    default: 'Northquay — Property along the northern waterfront',
    template: '%s | Northquay',
  },
  description:
    'Houses, apartments and land along the northern waterfront. Filter by price, size and location, then request a viewing.',
  openGraph: {
    type: 'website',
    siteName: 'Northquay',
    title: 'Northquay — Property along the northern waterfront',
    description:
      'Houses, apartments and land along the northern waterfront. Filter by price, size and location.',
  },
  robots: { index: true, follow: true },
};

export const viewport = {
  themeColor: '#f1f3f2',
  width: 'device-width',
  initialScale: 1,
};

const NAV = [
  { href: '/', label: 'Search' },
  { href: '/properties', label: 'All properties' },
  { href: '/agents', label: 'Our agents' },
  { href: '/saved', label: 'Saved searches' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-[var(--color-teal)] focus:px-3 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>

        <header className="sticky top-0 z-50 border-b border-[var(--color-line)] bg-[var(--color-quay)]/95 backdrop-blur">
          <div className="re-container flex flex-wrap items-center justify-between gap-4 py-4">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-[family-name:var(--font-display)] text-xl text-[var(--color-ink)]">
                Northquay
              </span>
              <span className="re-eyebrow hidden sm:inline">Est. 2004</span>
            </Link>

            <nav aria-label="Primary">
              <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {NAV.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm text-[var(--color-ink-body)] transition-colors duration-150 hover:text-[var(--color-teal)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/admin" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-teal)]">
                    Agent sign in
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="mt-24 border-t border-[var(--color-line)] bg-[var(--color-quay-raised)]">
          <div className="re-container grid gap-8 py-12 md:grid-cols-3">
            <div>
              <p className="re-eyebrow">Northquay</p>
              <p className="mt-3 text-[var(--color-ink)]">2 Harbour Steps, Northquay</p>
              <p className="text-[var(--color-ink-muted)]">+1 555 0198</p>
            </div>
            <div>
              <p className="re-eyebrow">Search</p>
              <ul className="mt-3 grid gap-1 text-sm">
                <li>
                  <Link href="/properties" className="hover:text-[var(--color-teal)]">
                    All properties
                  </Link>
                </li>
                <li>
                  <Link href="/properties?type=house" className="hover:text-[var(--color-teal)]">
                    Houses
                  </Link>
                </li>
                <li>
                  <Link href="/properties?type=apartment" className="hover:text-[var(--color-teal)]">
                    Apartments
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="re-eyebrow">Note</p>
              <p className="mt-3 max-w-sm text-sm text-[var(--color-ink-muted)]">
                Northquay is a demonstration agency built for the Universal Premium Web Architect
                acceptance run. The properties, the agents and the prices are fictional.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
