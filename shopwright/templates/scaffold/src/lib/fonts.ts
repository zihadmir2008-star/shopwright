import {
  DM_Sans,
  Fraunces,
  Inter,
  Manrope,
  Playfair_Display,
  Source_Sans_3,
} from 'next/font/google';

/**
 * Fonts.
 *
 * The brief names a heading family and a body family. Both are looked up in a
 * table of families that are known to exist on Google Fonts, so `next/font`
 * is only ever asked for a family it can actually download. A family that is
 * not in the table falls back to a system stack instead of breaking the build.
 *
 * The font CSS is fetched at build time and self-hosted by Next.js. If the
 * build machine has no access to Google Fonts, the fallback stacks in
 * `src/styles/tokens.css` keep the page readable.
 */

export type ResolvedFont = {
  /** The class next/font generated, empty for the system fallback. */
  className: string;
  /** A ready-to-use `font-family` value. */
  fontFamily: string;
  /** True when the family came from Google Fonts. */
  loaded: boolean;
};

type LoadedFont = {
  className: string;
  style: { fontFamily: string };
  variable: string;
};

const HEADING_FALLBACK =
  "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, 'Times New Roman', serif";
const BODY_FALLBACK =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const dmSans = DM_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-dm-sans' });
const fraunces = Fraunces({ subsets: ['latin'], display: 'swap', variable: '--font-fraunces' });
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
const manrope = Manrope({ subsets: ['latin'], display: 'swap', variable: '--font-manrope' });
const playfair = Playfair_Display({ subsets: ['latin'], display: 'swap', variable: '--font-playfair' });
const sourceSans = Source_Sans_3({ subsets: ['latin'], display: 'swap', variable: '--font-source-sans' });

function adapt(font: LoadedFont): ResolvedFont {
  return { className: font.className, fontFamily: font.style.fontFamily, loaded: true };
}

/**
 * The families this project knows how to load.
 * The key is the lower-cased family name as the brief writes it.
 */
const KNOWN_FONTS: Readonly<Record<string, () => ResolvedFont>> = {
  'dm sans': () => adapt(dmSans),
  fraunces: () => adapt(fraunces),
  inter: () => adapt(inter),
  manrope: () => adapt(manrope),
  'playfair display': () => adapt(playfair),
  'source sans 3': () => adapt(sourceSans),
};

/**
 * Resolve a family name from the brief.
 * An unknown family keeps the page readable with a system stack.
 */
export function resolveFont(family: string, role: 'heading' | 'body'): ResolvedFont {
  const key = family.trim().toLowerCase();
  const loader = KNOWN_FONTS[key];
  if (loader) {
    return loader();
  }
  return {
    className: '',
    fontFamily: role === 'heading' ? HEADING_FALLBACK : BODY_FALLBACK,
    loaded: false,
  };
}
