import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { ownExtensions } from './own-extensions.ts';
import { shares } from './sharing.ts';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss(), shares, ownExtensions],
  // All that can load, also later. From it Vite knows every package at the start. When it finds more of them, it can load the
  // page again.
  optimizeDeps: {
    entries: ['index.html', 'for-*.ts', '../../extensions/*/page/**/*.{ts,tsx}', '!../../extensions/**/*.test.*'],
  },
  build: { target: 'esnext', outDir: '../../dist/page', assetsDir: 'page', emptyOutDir: true },
});
