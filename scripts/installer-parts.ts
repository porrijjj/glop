/**
 * Leaves two plug-ins out of the installer that electron-builder uses, since nobody says under which license they are. NSIS
 * itself does what they did, in `installer.nsh`. Node loads this before electron-builder.
 */
import { cpSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { BESIDE } from './beside.ts';

/** What each of their calls becomes, and how many there are. */
const CALLS: readonly (readonly [call: string, instead: string, count: number])[] = [
  ['SpiderBanner::Show', '', 2], // NSIS then shows its own window
  ['WinShell::SetLnkAUMI', '!insertmacro sayApp', 5],
  ['WinShell::UninstShortcut', '!insertmacro unpin', 4],
  ['WinShell::UninstAppUserModelId', '', 1], // for a list in the taskbar, which Glopper has none of
];

/** A script with other calls in it. `found` counts them. */
function without(script: string, found: Map<string, number>): string {
  let now = script;
  for (const [call, instead] of CALLS)
    now = now.replaceAll(new RegExp(`^([ \\t]*)${call}\\b(.*)$`, 'gmu'), (_, before: string, after: string) => {
      found.set(call, (found.get(call) ?? 0) + 1);
      return instead === '' ? '' : `${before}${instead}${after}`;
    });
  return now;
}

/** Refuses scripts that are not as they were when this was written, so neither plug-in can come back unseen. */
function change(folder: string): void {
  const found = new Map<string, number>();
  for (const name of globSync('**/*.{nsh,nsi}', { cwd: folder })) {
    const file = join(folder, name);
    const script = without(readFileSync(file, 'utf8'), found);
    if (/SpiderBanner|WinShell/iu.test(script)) throw new Error(`${name} still needs SpiderBanner or WinShell`);
    writeFileSync(file, script);
  }
  for (const [call, , count] of CALLS)
    if (found.get(call) !== count)
      throw new Error(
        `electron-builder calls ${call} ${found.get(call) ?? 0} times and not ${count}, so look at its scripts again`,
      );
}

const its = createRequire(import.meta.resolve('electron-builder/cli.js'));
const util = its('app-builder-lib/out/targets/nsis/nsisUtil') as { nsisTemplatesDir?: string };
if (util.nsisTemplatesDir === undefined) throw new Error('electron-builder has its scripts somewhere else now');
const scripts = join(BESIDE, 'nsis');
cpSync(util.nsisTemplatesDir, scripts, { recursive: true });
change(scripts);
util.nsisTemplatesDir = scripts;
