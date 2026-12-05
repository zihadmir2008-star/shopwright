import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The scenario apps share one npm workspace, so their dependencies are hoisted
 * to the workspace root. Turbopack resolves modules inside `turbopack.root`
 * only, so the root must be the workspace root — otherwise React, zod and the
 * shared `@sc/*` packages are "not found" even though they are installed.
 */
const workspaceRoot = path.resolve(process.cwd(), '..', '..');

const nextConfig: NextConfig = {
  cacheComponents: false,
  // The scenario workspaces share source packages through npm workspaces; the
  // shared packages ship TypeScript source, so Next must compile them itself.
  transpilePackages: ['@sc/app-core', '@sc/db-core'],
  outputFileTracingRoot: workspaceRoot,
  turbopack: {
    root: workspaceRoot,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
