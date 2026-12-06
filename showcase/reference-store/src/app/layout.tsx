import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';

import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { resolveFont } from '@/lib/fonts';

import './globals.css';

/**
 * The fonts named in the brief, resolved against the families this project
 * knows how to load. An unknown family keeps a system stack instead of
 * breaking the build.
 */
const headingFont = resolveFont('Fraunces', 'heading');
const bodyFont = resolveFont('Source Sans 3', 'body');

const fontVariables = {
  '--sw-font-heading': headingFont.fontFamily,
  '--sw-font-body': bodyFont.fontFamily,
} as CSSProperties;

const LOCALES = 'en'
  .split(',')
  .map((code) => code.trim())
  .filter((code) => code.length > 0);

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'Aurelia Leatherworks',
    template: '%s | Aurelia Leatherworks',
  },
  description: 'Every bag is cut, stitched and finished by one pair of hands in our workshop.',
  applicationName: 'Aurelia Leatherworks',
  alternates: {
    canonical: '/',
    languages: Object.fromEntries(LOCALES.map((code) => [code, `/${code}`])),
  },
};

export const viewport: Viewport = {
  themeColor: '#1C1917',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-store="aurelia-leatherworks"
      data-brand-style="editorial"
      className={`${headingFont.className} ${bodyFont.className}`.trim()}
      style={fontVariables}
    >
      <body className="flex min-h-dvh flex-col bg-surface text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[var(--sw-z-toast)] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" className="flex-1 pt-[var(--sw-header-height)]">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
