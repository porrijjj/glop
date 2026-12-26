import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { ownExtensions } from './own-extensions.ts';
import { shares } from './sharing.ts';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss(), shares, ownExtensions],
  build: { target: 'esnext', outDir: '../../dist/page', assetsDir: 'page', emptyOutDir: true },
});
