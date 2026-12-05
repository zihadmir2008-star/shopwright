import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Writes the per-app boilerplate for a scenario workspace.
 *
 * The five scenario apps are genuinely separate Next.js applications with their
 * own routes, database, design system and tests. What they share is this
 * mechanical shell: the package manifest, the TypeScript config, the Next
 * config, the ESLint config and the Vitest config.
 *
 *   node scripts/scaffold-app.mjs <dir> <package-name> <port> <description>
 *
 * Paths are resolved from this script's own location, so the output always
 * lands in the workspace regardless of the current directory.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(HERE, '..');

const [, , dir, packageName, port, description] = process.argv;

if (!dir || !packageName || !port || !description) {
  process.stderr.write('usage: scaffold-app.mjs <dir> <package-name> <port> <description>\n');
  process.exit(1);
}

const root = path.join(WORKSPACE_ROOT, 'apps', dir);
fs.mkdirSync(path.join(root, 'src', 'app'), { recursive: true });

const files = {
  'package.json': `${JSON.stringify(
    {
      name: packageName,
      version: '0.1.0',
      private: true,
      type: 'module',
      description,
      scripts: {
        dev: `next dev -p ${port}`,
        build: 'next build',
        start: `next start -p ${port}`,
        lint: 'eslint',
        typecheck: 'tsc --noEmit',
        test: 'vitest run',
        'db:migrate': 'tsx src/db/migrate.ts',
        'db:seed': 'tsx src/db/seed.ts',
      },
      dependencies: {
        '@sc/app-core': '*',
        '@sc/db-core': '*',
        next: '16.4.6',
        react: '19.3.0',
        'react-dom': '19.3.0',
        zod: '^4.6.7',
      },
      devDependencies: {
        '@tailwindcss/turbopack': '4.3.3',
        '@types/node': '^24',
        '@types/react': '^19',
        '@types/react-dom': '^19',
        tailwindcss: '4.3.3',
        tsx: '^4.23.15',
        typescript: '^5',
        vitest: '^5.1.2',
      },
    },
    null,
    2,
  )}\n`,

  'tsconfig.json': `${JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2017',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'react-jsx',
        incremental: true,
        plugins: [{ name: 'next' }],
        paths: { '@/*': ['./src/*'] },
      },
      include: [
        'next-env.d.ts',
        '**/*.ts',
        '**/*.tsx',
        '.next/types/**/*.ts',
        '.next/dev/types/**/*.ts',
        '**/*.mts',
      ],
      exclude: ['node_modules'],
    },
    null,
    2,
  )}\n`,

  'next.config.ts': `import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The scenario apps share one npm workspace, so their dependencies are hoisted
 * to the workspace root. Turbopack resolves modules inside \`turbopack.root\`
 * only, so the root must be the workspace root — otherwise React, zod and the
 * shared \`@sc/*\` packages are "not found" even though they are installed.
 */
const workspaceRoot = path.resolve(process.cwd(), '..', '..');

const nextConfig: NextConfig = {
  cacheComponents: false,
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
`,

  'eslint.config.mjs': `import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts']),
]);

export default eslintConfig;
`,

  'vitest.config.ts': `import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
`,
};

for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(root, name), content, 'utf8');
}

process.stdout.write(`scaffolded ${packageName} in apps/${dir} (port ${port})\n`);
