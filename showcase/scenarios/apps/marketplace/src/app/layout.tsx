import type { Metadata } from 'next';
import { Archivo, IBM_Plex_Mono, Libre_Baskerville } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const display = Libre_Baskerville({
  variable: '--font-libre',
  subsets: ['latin'],
  weight: ['400', '700'],
  display: 'swap',
});

const body = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  display: 'swap',
});

const mono = IBM_Plex_Mono({
  variable: '--font-plex-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3104'),
  title: {
    default: 'Commonwork — A curated marketplace of independent makers',
    template: '%s | Commonwork',
  },
  description:
    'Ceramic, textile, woodwork and metalwork from independent makers. The platform takes 12% of each sale, shown on every line before you pay.',
  openGraph: {
    type: 'website',
    siteName: 'Commonwork',
    title: 'Commonwork — A curated marketplace of independent makers',
    description:
      'Ceramic, textile, woodwork and metalwork from independent makers. One basket, many makers, one payment.',
  },
};

export const viewport = {
  themeColor: '#faf7f2',
  width: 'device-width',
  initialScale: 1,
};

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/discover', label: 'Discover' },
  { href: '/makers', label: 'Makers' },
  { href: '/cart', label: 'Basket' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-[var(--color-platform)] focus:px-3 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>

        <header className="border-b border-[var(--color-line)] bg-[var(--color-ground)]">
          <div className="mk-container flex flex-wrap items-center justify-between gap-4 py-4">
            <Link href="/" className="font-[family-name:var(--font-display)] text-xl text-[var(--color-ink)]">
              Commonwork
            </Link>
            <nav aria-label="Primary">
              <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
                {NAV.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm text-[var(--color-ink-body)] transition-colors duration-150 hover:text-[var(--color-platform)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/sell" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-platform)]">
                    Sell
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-platform)]">
                    Operator
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="mt-24 border-t border-[var(--color-line)]">
          <div className="mk-container grid gap-8 py-12 md:grid-cols-3">
            <div>
              <p className="mk-eyebrow">Commonwork</p>
              <p className="mt-3 text-[var(--color-ink)]">A curated marketplace of independent makers.</p>
            </div>
            <div>
              <p className="mk-eyebrow">Fees</p>
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
                The platform takes 12% of each sale. Shipping is charged per maker, because every
                maker ships independently.
              </p>
            </div>
            <div>
              <p className="mk-eyebrow">Note</p>
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">
                A demonstration marketplace built for the Universal Premium Web Architect
                acceptance run. The makers, the listings and the orders are fictional.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
