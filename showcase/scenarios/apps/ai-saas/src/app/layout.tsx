import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const display = Space_Grotesk({
  variable: '--font-display-face',
  subsets: ['latin'],
  display: 'swap',
});

const body = Inter({
  variable: '--font-body-face',
  subsets: ['latin'],
  display: 'swap',
});

const mono = JetBrains_Mono({
  variable: '--font-mono-face',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3102'),
  title: {
    default: 'Cassini — An evaluation workspace for teams that ship on evidence',
    template: '%s | Cassini',
  },
  description:
    'Run evaluations, keep the prompts, the model, the token cost and the latency of every result in one place. Subscription pricing, no cart.',
  openGraph: {
    type: 'website',
    siteName: 'Cassini',
    title: 'Cassini — An evaluation workspace for teams that ship on evidence',
    description:
      'Run evaluations, keep the prompts, the model, the token cost and the latency of every result in one place.',
  },
};

export const viewport = {
  themeColor: '#07080a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-[var(--color-accent)] focus:px-3 focus:py-2 focus:text-[var(--color-void)]"
        >
          Skip to content
        </a>

        <header className="border-b border-[var(--color-line)]">
          <div className="cs-container flex flex-wrap items-center justify-between gap-4 py-4">
            <Link href="/" className="font-[family-name:var(--font-display)] text-lg text-[var(--color-ink)]">
              Cassini
            </Link>
            <nav aria-label="Primary">
              <ul className="flex flex-wrap items-center gap-5">
                {[
                  { href: '/', label: 'Product' },
                  { href: '/pricing', label: 'Pricing' },
                  { href: '/app', label: 'Console' },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-sm text-[var(--color-ink-muted)] transition-colors duration-150 hover:text-[var(--color-ink)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="border-t border-[var(--color-line)] mt-24">
          <div className="cs-container py-10 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[var(--color-ink-muted)]">
              Cassini — a demonstration platform built for the Universal Premium Web Architect
              acceptance run.
            </p>
            <p className="text-sm text-[var(--color-ink-muted)]">
              Runs execute through a deterministic local test adapter.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
