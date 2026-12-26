/** Makes what the app has beside glop itself: its icon, the programs of its command and what its installer needs. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { versionOf } from '#ways/command/itself.ts';
import { icon } from './icon.ts';
import { putNode } from './node.ts';

export const ICON = 'icon.ico';

/** With the compiler that every Windows has. */
function compile(source: string, folder: string, program: string): void {
  const compiler = join(process.env['SystemRoot'] ?? '', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  const words = ['-nologo', '-optimize', '-warnaserror', `-win32icon:${join(folder, ICON)}`];
  const from = join(import.meta.dirname, '../src/app', source);
  const { status, stdout } = spawnSync(compiler, [...words, `-out:${join(folder, program)}`, from], {
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(`Could not compile ${source}: ${stdout}`);
}

/** `from` is the commit, only for one that gets installed. */
export async function fill(folder: string, from?: string): Promise<void> {
  mkdirSync(folder);
  writeFileSync(join(folder, ICON), await icon());
  writeFileSync(join(folder, 'says.nsh'), `!define GLOP_SAYS "${versionOf(from)}"\n`);
  await putNode(folder);
  compile('command.cs', folder, 'glop.exe');
  compile('on-path.cs', folder, 'on-path.exe');
}
