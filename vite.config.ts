import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Relative base so the same build works on Vercel and inside Electron (file://).
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    // The testing tools ship in development and preview builds; the release on Vercel hides them (open with ?tools).
    __TOOLS__: JSON.stringify(process.env.VERCEL_ENV !== 'production'),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  server: { host: true, port: 5173 },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
