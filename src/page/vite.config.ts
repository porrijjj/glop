import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { ownExtensions, ownTypes } from './own-extensions.ts';
import { shares } from './sharing.ts';

/** Until the backend is there, `vite src/page` answers the calls itself with made-up records. */
const madeUp: Plugin = {
  name: 'made-up',
  async configureServer({ httpServer }) {
    const [{ madeUp: records }, { serve }] = await Promise.all([
      import('./made-up/answers.ts'),
      import('./made-up/server.ts'),
    ]);
    const { answers } = records(100_000);
    // Those who draw files are only known here
    const project: typeof answers.project = async (asked) => ({
      ...(await answers.project(asked)),
      fileTypes: ownTypes(),
    });
    if (httpServer) serve(httpServer, { ...answers, project });
  },
};

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss(), shares, ownExtensions, madeUp],
  build: { target: 'esnext', outDir: '../../dist/page', assetsDir: 'page', emptyOutDir: true },
});
