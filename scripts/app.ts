/**
 * Makes the app for this system: a folder in `dist/app` with a program that somebody starts like any other. It brings its own
 * Node, so nothing has to be installed. The first time it downloads Electron.
 *
 *     npm run app
 */
import { cpSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { packager } from '@electron/packager';
import { build, type InlineConfig } from 'vite';
import about from '#package.json' with { type: 'json' };

const top = join(import.meta.dirname, '..');
const dist = join(top, 'dist');
const files = join(dist, 'app-files');

const part = (file: string, format: 'es' | 'cjs', name: string): InlineConfig => ({
  configFile: false,
  root: join(top, 'src/app'),
  publicDir: false,
  ssr: { noExternal: true, external: ['electron'] },
  build: {
    ssr: file,
    target: 'node24',
    outDir: join(files, 'window'),
    emptyOutDir: false,
    rolldownOptions: { output: { format, entryFileNames: name, codeSplitting: false } },
  },
});

await import('./build.ts');
rmSync(files, { recursive: true, force: true });
await Promise.all([build(part('main.ts', 'es', 'main.mjs')), build(part('preload.ts', 'cjs', 'preload.cjs'))]);
for (const one of ['command', 'extensions', 'page', 'THIRD-PARTY-NOTICES.txt'])
  cpSync(join(dist, one), join(files, one), { recursive: true });
writeFileSync(
  join(files, 'package.json'),
  JSON.stringify({ name: 'glop', version: about.version, main: 'window/main.mjs' }),
);
const [folder] = await packager({
  dir: files,
  out: join(dist, 'app'),
  overwrite: true,
  prune: false, // it has no packages
  asar: false, // plain Node reads these files too
  win32metadata: { CompanyName: 'glop' }, // or it says who made Electron
  electronVersion: about.devDependencies.electron,
});
rmSync(files, { recursive: true });
console.log(folder);
