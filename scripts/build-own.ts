/** Builds the extensions that come with Glopper, each by itself and into the form that anybody else's has. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { build, type InlineConfig, type Plugin } from 'vite';
import type { SavedExtension } from '#backend/files/extension.ts';
import { SHARED } from '#page/sharing.ts';
import { OWN } from './own.ts';

/** By these names Glopper finds what the page has for extensions. */
const NAMES = new Map([
  ['#page/for-extensions.ts', 'glopper/page'],
  ['#page/for-pieces.ts', 'glopper/pieces'],
]);
const promised: Plugin = {
  name: 'promised',
  enforce: 'pre',
  resolveId: (file) => {
    const id = NAMES.get(file);
    return id === undefined ? undefined : { id, external: true };
  },
};

/** Nobody said that others may pass on the grammar for GLSL which that for C++ brings along, so ours is there instead. */
const licensed: Plugin = {
  name: 'licensed',
  enforce: 'pre',
  resolveId: (id, from = '') =>
    id === './glsl.mjs' && from.includes('@shikijs') ? join(OWN, 'text-files/page/glsl.ts') : undefined,
};

/** Without its ending. */
const nameOf = (file: string) => join(dirname(file), basename(file, extname(file))).replaceAll('\\', '/');
const named = (files: Iterable<string>, folder: string) =>
  Object.fromEntries([...files].map((file) => [nameOf(file), join(folder, file)]));

const shared: InlineConfig = { configFile: false, logLevel: 'error' };

/** What draws its files, with everything it needs but what the page shares with it. */
const pages = (folder: string, outDir: string, files: ReadonlySet<string>, more: readonly Plugin[]): InlineConfig => {
  const beside = { chunkFileNames: 'page/[name]-[hash].js', assetFileNames: 'page/[name]-[hash][extname]' };
  return {
    ...shared,
    root: folder,
    base: './',
    publicDir: false,
    plugins: [promised, ...more],
    build: {
      target: 'esnext',
      outDir,
      emptyOutDir: false,
      modulePreload: false,
      rolldownOptions: {
        input: named(files, folder),
        external: [...SHARED],
        preserveEntrySignatures: 'strict',
        output: { entryFileNames: '[name].js', ...beside },
      },
    },
    worker: {
      format: 'es',
      plugins: () => [licensed],
      rolldownOptions: { output: { entryFileNames: 'page/[name]-[hash].js', ...beside } },
    },
  };
};

/** What Glopper itself runs of it, each in one file, since Glopper only notices that this one changed. */
const backend = (folder: string, outDir: string, file: string, more: readonly Plugin[]): InlineConfig => ({
  ...shared,
  root: folder,
  plugins: [...more],
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: true,
    target: 'node24',
    outDir,
    emptyOutDir: false,
    rolldownOptions: {
      input: named([file], folder),
      output: { entryFileNames: '[name].mjs', codeSplitting: false },
    },
  },
});

async function buildOne(folder: string, outDir: string, more: readonly Plugin[]): Promise<void> {
  const says = JSON.parse(readFileSync(join(folder, 'extension.json'), 'utf8')) as SavedExtension;
  const { file_types: types = [], views = [], sections = [], property_kinds: kinds = [], guides = [] } = says;
  const all = (key: 'backend' | 'page' | 'style') =>
    new Set(
      [...types, ...views, ...sections, ...kinds].flatMap((one) => (key in one ? (one[key as 'page'] ?? []) : [])),
    );
  mkdirSync(outDir, { recursive: true });
  const drawn = all('page');
  await Promise.all([
    ...(drawn.size === 0 ? [] : [build(pages(folder, outDir, drawn, more))]),
    ...[...all('backend')].map((file) => build(backend(folder, outDir, file, more))),
  ]);
  const told = ['onboarding.md'].filter((file) => existsSync(join(folder, file)));
  for (const file of [...all('style'), ...guides.map((one) => one.file), ...told]) {
    mkdirSync(dirname(join(outDir, file)), { recursive: true });
    copyFileSync(join(folder, file), join(outDir, file));
  }
  const names: Readonly<Record<string, string>> = { backend: '.mjs', page: '.js' };
  const built = (key: string, value: unknown) =>
    typeof value === 'string' && key in names ? `${nameOf(value)}${names[key] ?? ''}` : value;
  writeFileSync(join(outDir, 'extension.json'), `${JSON.stringify(says, built, 2)}\n`);
}

/** `more` sees each of these builds. */
export async function buildOwn(outDir: string, more: readonly Plugin[] = []): Promise<void> {
  rmSync(outDir, { recursive: true, force: true });
  const folders = readdirSync(OWN, { withFileTypes: true }).filter((one) => one.isDirectory());
  await Promise.all(folders.map(({ name }) => buildOne(join(OWN, name), join(outDir, name), more)));
}
