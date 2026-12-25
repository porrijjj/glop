/** Look dev is a page of its own, with the pieces of glop's page and nothing of a project. */
import glop from '#page/vite.config.ts';

export default {
  ...glop,
  root: import.meta.dirname,
  base: './',
  build: { target: 'esnext', outDir: '../../dist/look-dev', emptyOutDir: true },
};
