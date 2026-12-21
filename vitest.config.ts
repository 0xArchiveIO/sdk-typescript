import { defineConfig } from 'vitest/config';
import { version } from './package.json';

export default defineConfig({
  define: { __OXARCHIVE_SDK_VERSION__: JSON.stringify(version) },
  // Run the copyable examples against source without requiring a dist build.
  resolve: { alias: { '@0xarchive/sdk': `${__dirname}/src/index.ts` } },
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 30000,
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.d.ts'],
    },
  },
});
