/** Makes what the app has beside Glopper itself: its icon, the programs of its command and what its installer needs. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { colorIn, OF_SMALL_WINDOW } from './named-colors.ts';
import { versionOf } from '#ways/command/itself.ts';
import { icon } from './icon.ts';
import { putNode } from './node.ts';

export const ICON = 'icon.ico';
/** The folder for all of it, which is only there while the app is packed. */
export const BESIDE = join(import.meta.dirname, '../dist/app-beside');

/** With the compiler that every Windows has. */
function compile(source: string, program: string, ...more: readonly string[]): void {
  const compiler = join(process.env['SystemRoot'] ?? '', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  const words = ['-nologo', '-optimize', '-warnaserror', `-win32icon:${join(BESIDE, ICON)}`, ...more];
  const from = join(import.meta.dirname, '../src/app', source);
  const { status, stdout } = spawnSync(compiler, [...words, `-out:${join(BESIDE, program)}`, from], {
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(`Could not compile ${source}: ${stdout}`);
}

/** `from` is the commit, only for one that gets installed. */
export async function fill(from?: string): Promise<void> {
  mkdirSync(BESIDE);
  writeFileSync(join(BESIDE, ICON), await icon());
  const css = readFileSync(join(import.meta.dirname, '../src/page/styles/names.css'), 'utf8');
  const colors = OF_SMALL_WINDOW.map((name) => colorIn(css, name));
  const says = {
    GLOPPER_SAYS: versionOf(from),
    GLOPPER_LIGHT: colors.map(([light]) => light).join(' '),
    GLOPPER_DARK: colors.map(([, dark]) => dark).join(' '),
  };
  writeFileSync(
    join(BESIDE, 'says.nsh'),
    Object.entries(says)
      .map(([name, value]) => `!define ${name} "${value}"\n`)
      .join(''),
  );
  await putNode(BESIDE);
  compile('command.cs', 'glopper.exe');
  compile('on-path.cs', 'on-path.exe');
  compile('updating.cs', 'updating.exe', '-target:winexe', `-resource:${join(BESIDE, ICON)},${ICON}`);
}
