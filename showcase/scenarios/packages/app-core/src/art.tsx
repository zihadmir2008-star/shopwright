/**
 * Deterministic generated artwork.
 *
 * Image generation is unavailable in this environment (the provider returned
 * HTTP 402), so every scenario uses original vector artwork instead of
 * photography. The generator is seeded from a string, so a project always gets
 * the same composition and the output is reproducible — and it is *labelled* as
 * generated abstract artwork, never passed off as a photograph.
 *
 * Each scenario passes its own palette, so the five workspaces do not share a
 * visual identity.
 */

export type ArtPalette = {
  base: string;
  mid: string;
  accent: string;
  ink: string;
};

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type GeneratedArtProps = {
  seed: string;
  palette: ArtPalette;
  /** Intrinsic aspect ratio of the artwork. */
  ratio?: number;
  className?: string;
  /** Accessible description. Pass `null` for purely decorative use. */
  alt?: string | null;
  title?: string;
};

export function GeneratedArt({
  seed,
  palette,
  ratio = 4 / 3,
  className,
  alt = null,
  title,
}: GeneratedArtProps) {
  const rand = mulberry32(hashSeed(seed));
  const width = 800;
  const height = Math.round(width / ratio);

  const shapes: React.ReactNode[] = [];
  const count = 5 + Math.floor(rand() * 4);

  for (let i = 0; i < count; i += 1) {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = (0.08 + rand() * 0.28) * Math.min(width, height);
    const fill = [palette.mid, palette.accent, palette.base][i % 3];
    const opacity = (0.18 + rand() * 0.4).toFixed(2);

    if (rand() > 0.55) {
      const size = r * (1.2 + rand());
      shapes.push(
        <rect
          key={i}
          x={cx - size / 2}
          y={cy - size / 2}
          width={size}
          height={size}
          rx={size * 0.12}
          fill={fill}
          opacity={opacity}
          transform={`rotate(${(rand() * 40 - 20).toFixed(1)} ${cx} ${cy})`}
        />,
      );
    } else {
      shapes.push(
        <circle key={i} cx={cx} cy={cy} r={r} fill={fill} opacity={opacity} />,
      );
    }
  }

  const lines = [];
  for (let i = 0; i < 3; i += 1) {
    const y = height * (0.25 + rand() * 0.5);
    lines.push(
      <line
        key={`l${i}`}
        x1={0}
        y1={y}
        x2={width}
        y2={y + (rand() * 80 - 40)}
        stroke={palette.ink}
        strokeWidth={1}
        opacity={0.14}
      />,
    );
  }

  const gradientId = `grad-${hashSeed(seed).toString(36)}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role={alt ? 'img' : 'presentation'}
      aria-label={alt ?? undefined}
      aria-hidden={alt ? undefined : true}
    >
      {alt ? <title>{title ?? alt}</title> : null}
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.base} />
          <stop offset="100%" stopColor={palette.mid} />
        </linearGradient>
      </defs>
      <rect width={width} height={height} fill={`url(#${gradientId})`} />
      {lines}
      {shapes}
      <rect
        width={width}
        height={height}
        fill="none"
        stroke={palette.ink}
        strokeWidth={2}
        opacity={0.18}
      />
    </svg>
  );
}
