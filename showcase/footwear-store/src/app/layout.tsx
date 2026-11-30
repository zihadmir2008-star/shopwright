import type { Metadata } from 'next';
import { Fraunces, Manrope } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  variable: '--font-fraunces',
  subsets: ['latin'],
  display: 'swap',
  axes: ['opsz'],
});

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'CAIRN & CO. — Resolvable footwear, made by hand',
    template: '%s | CAIRN & CO.',
  },
  description:
    'A workshop making resolable footwear. Vegetable-tanned leather, Goodyear welts, and stock levels we publish honestly.',
  openGraph: {
    type: 'website',
    siteName: 'CAIRN & CO.',
    title: 'CAIRN & CO. — Resolvable footwear, made by hand',
    description:
      'A workshop making resolable footwear. Vegetable-tanned leather, Goodyear welts, and stock levels we publish honestly.',
    images: ['/og-image.svg'],
  },
  twitter: { card: 'summary_large_image' },
};

export const viewport = {
  themeColor: '#1c1917',
  width: 'device-width',
  initialScale: 1,
};

/**
 * The root layout is intentionally thin: html, body and fonts only.
 *
 * The storefront shell lives in `src/app/(storefront)/layout.tsx` and the admin
 * back-office in `src/app/admin/layout.tsx`, so each surface owns its own
 * chrome — the admin is a separate application, not the shop with a different
 * page.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-surface text-ink-body">{children}</body>
    </html>
  );
}
