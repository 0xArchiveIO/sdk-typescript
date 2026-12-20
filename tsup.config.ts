import { defineConfig } from 'tsup';
import { version } from './package.json';

export default defineConfig({
  define: { __OXARCHIVE_SDK_VERSION__: JSON.stringify(version) },
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  sourcemap: false,
  minify: false,
  splitting: false,
});
