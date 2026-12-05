import { GeneratedArt } from '@sc/app-core/art';

/**
 * Dish and interior artwork.
 *
 * Image generation is unavailable in this environment, so the house uses
 * original deterministic vector artwork instead of photography. The palettes
 * are warm and candlelit so the media sits inside the room's colour scheme
 * rather than fighting it.
 */

const PALETTES = [
  { base: '#1b120b', mid: '#4a2f16', accent: '#cf9139', ink: '#f2eadd' },
  { base: '#140f0c', mid: '#3b2a1c', accent: '#efb257', ink: '#f2eadd' },
  { base: '#1a1110', mid: '#573029', accent: '#c9754a', ink: '#f2eadd' },
];

export function paletteFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

export function DishArt({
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
      style={{
        aspectRatio: String(ratio),
        overflow: 'hidden',
        borderRadius: 'var(--radius-media)',
        background: '#12100d',
      }}
    >
      <GeneratedArt seed={seed} palette={paletteFor(seed)} alt={alt} ratio={ratio} />
    </div>
  );
}
