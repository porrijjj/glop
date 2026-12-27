/** Says what the installer checks: that there is room for the app before anything changes, and all of it at the end. */
import { globSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { BESIDE } from './beside.ts';

const MEGABYTE = 1024 ** 2;
/** For the time in which everything is there unpacked twice and packed twice. */
const TIMES = 3;

/** For electron-builder, once the app is as it gets installed and before the installer is made. */
export default function list({ file }: { readonly file: string }): void {
  const app = join(dirname(file), 'win-unpacked');
  const all = globSync('**/*', { cwd: app, withFileTypes: true })
    .filter((one) => one.isFile())
    .map((one) => join(one.parentPath, one.name))
    .map((path) => ({ path: path.slice(app.length + 1), size: statSync(path).size }));
  const size = all.reduce((sum, one) => sum + one.size, 0);
  const lines = [
    `!define GLOPPER_NEEDS ${Math.ceil((size * TIMES) / MEGABYTE)} ; megabytes`,
    '!macro compareAll',
    ...all.map((one) => `  !insertmacro compare "${one.path.replaceAll('$', '$$$$')}" ${one.size}`),
    '!macroend',
  ];
  writeFileSync(join(BESIDE, 'whole.nsh'), `${lines.join('\n')}\n`);
}
