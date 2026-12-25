/**
 * The `glop` command that people get. `npm run build` makes one file of it, with everything it needs, since Node takes most of
 * its time to start for finding and reading many files. The page lies beside its folder.
 */
/// <reference types="vite/types/importMeta.d.ts" />
import { join } from 'node:path';
import { findExtensions } from '#backend/extensions/installed.ts';
import { readFileType } from '#backend/files/file-type.ts';
import { startServing } from '#ways/open.ts';
import { home } from './home.ts';
import { start } from './start.ts';

/** There are no folders to look into any more once it is one file, so Vite looks while it makes that. */
const own = import.meta.glob('../types/*/backend.ts', { eager: true });
const types = Object.entries(own).map(([file, type]) => readFileType(file.split('/').at(-2) ?? '', type));

const extensions = findExtensions(home);
await start({
  home,
  finds: () => ({ extensions: extensions(), types }),
  page: join(import.meta.dirname, '../page'),
  guides: import.meta.dirname,
  start: () => {
    startServing(home);
  },
});
