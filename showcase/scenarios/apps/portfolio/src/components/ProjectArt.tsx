import { GeneratedArt } from '@sc/app-core/art';

const PALETTES = [
  { base: '#1b1a17', mid: '#3a3a33', accent: '#d8452a', ink: '#f3efe7' },
  { base: '#101418', mid: '#274b3d', accent: '#e0c46a', ink: '#f3efe7' },
  { base: '#241a1c', mid: '#6b3a3f', accent: '#e8b04b', ink: '#f6efea' },
  { base: '#15161a', mid: '#3b3f52', accent: '#c8d4e3', ink: '#f3efe7' },
];

export function paletteFor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTES[hash % PALETTES.length];
}

export function ProjectArt({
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
      style={{ aspectRatio: String(ratio), overflow: 'hidden', background: '#e8e2d6' }}
    >
      <GeneratedArt seed={seed} palette={paletteFor(seed)} alt={alt} ratio={ratio} />
    </div>
  );
}
