/** Makes everything people get, in `dist`: the page, the command with its guides, and the extensions that come with glop. */
import { join } from 'node:path';
import { build } from 'vite';
import { buildOwn } from './build-own.ts';

const top = join(import.meta.dirname, '..');
await Promise.all([
  build({ configFile: join(top, 'page/vite.config.ts') }),
  build({ configFile: join(import.meta.dirname, 'vite.config.ts') }),
  buildOwn(join(top, 'dist/extensions')),
]);
