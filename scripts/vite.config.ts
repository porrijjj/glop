/** Makes one file of the `glopper` command, with what it tells somebody new beside it. */
import { defineConfig } from 'vite';
import { madeFrom } from './made.ts';

export default defineConfig({
  ...madeFrom(),
  root: import.meta.dirname,
  publicDir: '../src/onboarding',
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
