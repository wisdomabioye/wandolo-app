import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Set by the Pages workflow to `/<repo>/`; `/` for local development.
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    css: true,
    coverage: {
      provider: 'v8',
      // Presentational entry points / config aren't unit-tested directly.
      exclude: ['src/main.tsx', 'src/App.tsx', '**/*.config.*', 'vitest.setup.ts'],
    },
  },
});
