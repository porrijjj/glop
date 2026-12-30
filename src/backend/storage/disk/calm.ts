/**
 * Keeps a look at a project from filling the messages of the system about it.
 *
 * Windows notes when somebody last opened a folder, once an hour has gone by since then, and says that as a change of the folder.
 * It keeps only a few messages at a time. So whoever goes through many folders that nobody opened for an hour makes it lose some,
 * and nobody could tell whether one of those was a real change. Once each folder was opened, it says nothing for an hour.
 */
import { type Dirent, promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import { whyShut } from '#backend/files/shut.ts';
import { Walk } from './walk.ts';

/** A little less than an hour, since one can be over while somebody goes through the folders. */
const RECENT = 50 * 60_000;
/** So many tell whether the others would be noted. */
const FEW = 200;

const evenly = (all: readonly string[], count: number): string[] =>
  Array.from({ length: count }, (_, n) => all[Math.floor((n * all.length) / count)] ?? '');

/** When somebody last opened it. A folder that nobody can ask about counts as opened just now. */
const openedAt = (folder: string): Promise<number> =>
  promises.stat(folder).then(
    ({ atimeMs }) => atimeMs,
    () => Date.now(),
  );

/** Whether the system would say that somebody opened one of these folders. Some drives never note it. */
async function isNoted(root: string, folders: readonly string[]): Promise<boolean> {
  let isAny = false;
  await fewAtATime(evenly(folders, FEW), async (name) => {
    const folder = join(root, name);
    const before = await openedAt(folder);
    if (Date.now() - before < RECENT) return;
    await promises.readdir(folder).catch(whyShut);
    isAny ||= (await openedAt(folder)) !== before;
  });
  return isAny;
}

/** Opens every folder that a look goes through, unless a few of them tell that nobody would hear of it. Only for before somebody listens. */
export async function openAll(root: string): Promise<void> {
  const walk = new Walk(root);
  let isNeeded = false;
  for (let folders = ['']; folders.length > 0;) {
    isNeeded ||= folders.length >= FEW && (await isNoted(root, folders));
    if (folders.length >= FEW && !isNeeded) return;
    const inside: string[] = [];
    await fewAtATime(folders, async (folder) => {
      const rows: Dirent[] | string | undefined = await promises
        .readdir(join(root, folder), { withFileTypes: true })
        .catch(whyShut);
      inside.push(...walk.take(folder, rows));
    });
    folders = inside;
  }
}
