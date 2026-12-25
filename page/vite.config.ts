import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Until the backend is there, `vite page` answers the calls itself with made-up records. */
const madeUp: Plugin = {
  name: 'made-up',
  async configureServer({ httpServer }) {
    const [{ madeUp: records }, { serve }] = await Promise.all([
      import('./made-up/answers.ts'),
      import('./made-up/server.ts'),
    ]);
    if (httpServer) serve(httpServer, records(100_000).answers);
  },
};

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss(), madeUp],
  build: { target: 'esnext', outDir: '../dist/page', assetsDir: 'page', emptyOutDir: true },
});
