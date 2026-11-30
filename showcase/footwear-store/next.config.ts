import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Cache Components (Next 16) requires every uncached read to sit behind a
  // <Suspense> boundary. This storefront renders live cart and session state
  // in the root layout, so the whole tree is request-time by design and the
  // strict mode is disabled rather than wrapped in placeholders that would
  // flash an empty header.
  cacheComponents: false,
  turbopack: {
    root: process.cwd(),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
