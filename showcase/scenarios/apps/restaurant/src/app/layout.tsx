import type { Metadata } from 'next';
import { Barlow, Cormorant_Garamond } from 'next/font/google';
import Link from 'next/link';
import './globals.css';

const display = Cormorant_Garamond({
  variable: '--font-cormorant',
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  display: 'swap',
});

const body = Barlow({
  variable: '--font-barlow',
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3103'),
  title: {
    default: 'Ember & Ash — A candlelit tasting room',
    template: '%s | Ember & Ash',
  },
  description:
    'A candlelit tasting room in the old foundry district. Fire, smoke and the season, served over three seatings each evening. Reserve a table.',
  openGraph: {
    type: 'website',
    siteName: 'Ember & Ash',
    title: 'Ember & Ash — A candlelit tasting room',
    description:
      'Fire, smoke and the season, served over three seatings each evening. Reserve a table.',
  },
  robots: { index: true, follow: true },
};

export const viewport = {
  themeColor: '#12100d',
  width: 'device-width',
  initialScale: 1,
};

const NAV = [
  { href: '/', label: 'The House' },
  { href: '/menu', label: 'Menu' },
  { href: '/reservations', label: 'Reservations' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-[var(--color-candle)] focus:px-3 focus:py-2 focus:text-[#16110a]"
        >
          Skip to content
        </a>

        {/* The reserve call to action lives in the header, so it is on every
            page of the site without each page having to remember it. */}
        <header className="sticky top-0 z-50 border-b border-[var(--color-hairline)] bg-[var(--color-ember)]">
          <div className="rest-container flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-5">
            <Link href="/" className="group flex flex-col">
              <span className="font-[family-name:var(--font-display)] text-2xl leading-none tracking-[0.02em]">
                Ember&nbsp;&amp;&nbsp;Ash
              </span>
              <span className="rest-eyebrow mt-1.5 transition-colors duration-500 group-hover:text-[var(--color-candle)]">
                Foundry District
              </span>
            </Link>

            <nav aria-label="Primary" className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <ul className="flex flex-wrap items-center gap-x-8 gap-y-2">
                {NAV.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="rest-eyebrow transition-colors duration-500 hover:text-[var(--color-candle)]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/admin"
                    className="rest-eyebrow text-[var(--color-parchment-muted)] transition-colors duration-500 hover:text-[var(--color-candle)]"
                  >
                    Staff
                  </Link>
                </li>
              </ul>

              <Link href="/reservations" className="rest-button">
                Reserve a table
              </Link>
            </nav>
          </div>
        </header>

        <main id="main">{children}</main>

        <footer className="rest-container mt-32 pb-16">
          <div className="rest-rule grid gap-10 pt-10 md:grid-cols-3">
            <div>
              <p className="rest-eyebrow">Find us</p>
              <p className="mt-3 text-lg">14 Kiln Row</p>
              <p className="text-[var(--color-parchment-muted)]">Foundry District</p>
              <p className="mt-3 text-[var(--color-parchment-soft)]">+1 555 0177</p>
            </div>

            <div>
              <p className="rest-eyebrow">Service</p>
              <p className="mt-3 max-w-xs text-[var(--color-parchment-soft)]">
                Tuesday to Sunday, dinner from 5:30 pm until late. Closed Mondays.
              </p>
              <p className="mt-3 text-[var(--color-parchment-muted)]">
                Three seatings: 5:30, 6:45 and 8:15.
              </p>
            </div>

            <div>
              <p className="rest-eyebrow">A note</p>
              <p className="mt-3 max-w-sm text-sm text-[var(--color-parchment-muted)]">
                Ember &amp; Ash is a demonstration restaurant built for the Universal Premium Web
                Architect acceptance run. The kitchen, the menu, the address and the guests are
                fictional.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
