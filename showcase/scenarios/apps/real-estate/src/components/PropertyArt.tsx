import { GeneratedArt } from '@sc/app-core/art';

const PALETTES = [
  { base: '#dfe6e4', mid: '#7f9d98', accent: '#0d6e63', ink: '#101a1f' },
  { base: '#e4e2dc', mid: '#a99a7f', accent: '#9a7414', ink: '#101a1f' },
  { base: '#dde3e7', mid: '#6f8a9c', accent: '#2f5d75', ink: '#101a1f' },
  { base: '#e6e1e0', mid: '#9c8078', accent: '#a4392f', ink: '#101a1f' },
];

export function paletteFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

/**
 * Property imagery.
 *
 * Image generation is unavailable in this environment, so every listing uses
 * original deterministic vector artwork rather than photography. The palette is
 * cool and architectural so the imagery sits with the filter-first chrome.
 */
export function PropertyArt({
  seed,
  alt,
  className,
  ratio = 4 / 3,
}: {
  seed: string;
  alt: string;
  className?: string;
  ratio?: number;
}) {
  return (
    <div
      className={className}
      style={{ aspectRatio: String(ratio), overflow: 'hidden', background: '#e7eae9' }}
    >
      <GeneratedArt seed={seed} palette={paletteFor(seed)} alt={alt} ratio={ratio} />
    </div>
  );
}
