/** Makes everything people get, in `dist`: the page, the command with its guides, the extensions that come with glop, and the notices of all code in them. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { buildOwn } from './build-own.ts';
import { notices, shipping } from './licenses.ts';

const top = join(import.meta.dirname, '..');
const { files, plugin } = shipping();
await Promise.all([
  build({ configFile: join(top, 'src/page/vite.config.ts'), plugins: [plugin] }),
  build({ configFile: join(import.meta.dirname, 'vite.config.ts'), plugins: [plugin] }),
  buildOwn(join(top, 'dist/extensions'), [plugin]),
]);
writeFileSync(join(top, 'dist/THIRD-PARTY-NOTICES.txt'), notices(files));
