/**
 * Makes everything people get, in `dist`: the page, the command with its guides, the extensions that come with glopper,
 * and the notices of all code in them.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build, type InlineConfig } from 'vite';
import { installers } from './borrowed.ts';
import { buildOwn } from './build-own.ts';
import { notices, shipping } from './licenses.ts';
import { madeFrom } from './made.ts';

const top = join(import.meta.dirname, '..');

/** `from` is the commit, only for one that gets installed, and `others` are built with it. */
export async function buildAll(from?: string, others: readonly InlineConfig[] = []): Promise<void> {
  process.chdir(top); // what is built names each file from here, and never a folder of this computer
  const { files, plugin } = shipping();
  await Promise.all([
    build({ configFile: join(top, 'src/page/vite.config.ts'), plugins: [plugin] }),
    build({ configFile: join(import.meta.dirname, 'vite.config.ts'), plugins: [plugin], ...madeFrom(from) }),
    buildOwn(join(top, 'dist/extensions'), [plugin]),
    ...others.map((one) => build({ ...one, plugins: [plugin] })),
  ]);
  writeFileSync(join(top, 'dist/THIRD-PARTY-NOTICES.txt'), notices(files, from === undefined ? [] : [installers()]));
}
