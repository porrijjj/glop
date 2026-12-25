/** Look dev is a page of its own, with the pieces of glop's page and nothing of a project. */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

export default {
  root: import.meta.dirname,
  base: './',
  plugins: [react(), tailwindcss()],
  build: { target: 'esnext', outDir: '../../dist/look-dev', assetsDir: 'page', emptyOutDir: true },
};
