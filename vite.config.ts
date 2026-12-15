import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Relative base so the same build works on Vercel and inside Electron (file://).
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    // The version shown on the title screen and the battle screen.
    __VERSION__: JSON.stringify(version),
    // The testing tools ship in development and preview builds; the release on Vercel hides them (open with ?tools).
    __TOOLS__: JSON.stringify(process.env.VERCEL_ENV !== 'production'),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    // Hashed bundles get their own folder, apart from the shipped assets in public/assets, so they can be cached for good.
    assetsDir: 'bundle',
  },
  server: { host: true, port: 5173 },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
