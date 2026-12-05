import { GeneratedArt } from '@sc/app-core/art';

const PALETTES = [
  { base: '#efe7db', mid: '#c9a882', accent: '#9a6b3f', ink: '#1b1714' },
  { base: '#e7ece5', mid: '#9db295', accent: '#5d7a52', ink: '#1b1714' },
  { base: '#eee6e3', mid: '#c99f8e', accent: '#a4552f', ink: '#1b1714' },
  { base: '#e6e9ec', mid: '#9fb0bd', accent: '#4a5b6b', ink: '#1b1714' },
];

export function paletteFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

/**
 * Listing imagery.
 *
 * Image generation is unavailable in this environment, so every listing uses
 * original deterministic vector artwork rather than photography. The palettes
 * sit in the same warm range as the marketplace chrome, and the maker's own
 * accent colour is drawn on top of it by the card that holds it.
 */
export function ListingArt({
  seed,
  alt,
  className,
  ratio = 1,
}: {
  seed: string;
  alt: string;
  className?: string;
  ratio?: number;
}) {
  return (
    <div
      className={className}
      style={{ aspectRatio: String(ratio), overflow: 'hidden', background: '#f0ebe2' }}
    >
      <GeneratedArt seed={seed} palette={paletteFor(seed)} alt={alt} ratio={ratio} />
    </div>
  );
}
