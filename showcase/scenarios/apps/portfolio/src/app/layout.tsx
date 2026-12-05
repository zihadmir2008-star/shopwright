import type { Metadata } from 'next';
import { Bodoni_Moda, Jost } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const display = Bodoni_Moda({
  variable: '--font-display-face',
  subsets: ['latin'],
  display: 'swap',
});

const body = Jost({
  variable: '--font-body-face',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3101'),
  title: {
    default: 'Alden Rowe — Design for things that have to last',
    template: '%s | Alden Rowe',
  },
  description:
    'An independent design studio working in identity, editorial, digital products and art direction. Selected work, studio notes and a way to start a conversation.',
  openGraph: {
    type: 'website',
    siteName: 'Alden Rowe',
    title: 'Alden Rowe — Design for things that have to last',
    description:
      'An independent design studio working in identity, editorial, digital products and art direction.',
  },
  robots: { index: true, follow: true },
};

export const viewport = {
  themeColor: '#f3efe7',
  width: 'device-width',
  initialScale: 1,
};

const NAV = [
  { href: '/', label: 'Index' },
  { href: '/work', label: 'Work' },
  { href: '/about', label: 'Studio' },
  { href: '/contact', label: 'Contact' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a
          href="#main"
          className="pf-container sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-[var(--color-ink)] focus:px-3 focus:py-2 focus:text-[var(--color-paper)]"
        >
          Skip to content
        </a>

        <header className="pf-container flex flex-wrap items-baseline justify-between gap-4 py-6">
          <Link href="/" className="font-[family-name:var(--font-display)] text-xl tracking-tight">
            Alden&nbsp;Rowe
          </Link>
          <nav aria-label="Primary">
            <ul className="flex flex-wrap items-center gap-6">
              {NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="pf-eyebrow transition-colors duration-200 hover:text-[var(--color-accent)]"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/admin" className="pf-eyebrow text-[var(--color-ink-muted)] hover:text-[var(--color-accent)]">
                  Studio login
                </Link>
              </li>
            </ul>
          </nav>
        </header>

        <main id="main">{children}</main>

        <footer className="pf-container mt-32 pb-16">
          <div className="pf-rule pt-8 grid gap-8 md:grid-cols-3">
            <div>
              <p className="pf-eyebrow">Studio</p>
              <p className="mt-2 text-lg">Alden Rowe</p>
              <p className="text-[var(--color-ink-muted)]">Independent design practice</p>
            </div>
            <div>
              <p className="pf-eyebrow">Contact</p>
              <p className="mt-2">studio@aldenrowe.example</p>
              <p className="text-[var(--color-ink-muted)]">+1 555 0142</p>
            </div>
            <div>
              <p className="pf-eyebrow">Note</p>
              <p className="mt-2 max-w-xs text-sm text-[var(--color-ink-muted)]">
                A demonstration studio built for the Universal Premium Web Architect acceptance run.
                The people, projects and clients shown are fictional.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
