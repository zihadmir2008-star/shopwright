import type { NextConfig } from 'next';

/**
 * The storefront runs on the App Router with the default webpack pipeline.
 * No custom webpack configuration is needed: Tailwind v4 is wired through
 * PostCSS, and the type checker runs through the TypeScript plugin.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
