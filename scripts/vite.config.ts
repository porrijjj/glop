/** Makes one file of the `glopper` command. */
import { defineConfig } from 'vite';
import { madeFrom } from './made.ts';

export default defineConfig({
  ...madeFrom(),
  root: import.meta.dirname,
  publicDir: false,
  ssr: { noExternal: true }, // nobody has our packages
  build: {
    ssr: 'built.ts',
    target: 'node24',
    outDir: '../dist/command',
    emptyOutDir: true,
    // By this name Node knows what it is, wherever it lies
    rolldownOptions: { output: { entryFileNames: 'glopper.mjs', codeSplitting: false } },
  },
});
