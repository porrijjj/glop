/**
 * Keeps a look at a project from filling the messages of the system about it.
 *
 * Windows says that a folder changed when somebody opens it for the first time after something was put there, such as by Git, or
 * after nobody did for an hour. It keeps only a few messages at a time. So whoever goes through many such folders makes it lose
 * some, and nobody could tell whether one of those was a real change. Once each folder was opened, it says nothing for an hour.
 */
import { type Dirent, promises, watch } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import { whyShut } from '#backend/files/shut.ts';
import { Walk } from './walk.ts';

/** So many tell whether the system would say something about the others. */
const FEW = 200;
/** It says it within a few milliseconds. */
const SOON = 20;

const evenly = (all: readonly string[], count: number): string[] =>
  Array.from({ length: count }, (_, n) => all[Math.floor((n * all.length) / count)] ?? '');

/** Whether the system says that somebody opened one of these folders. Some drives never do. */
async function isTold(root: string, folders: readonly string[]): Promise<boolean> {
  const some = new Set(evenly(folders, FEW).map((name) => join(name)));
  let isAny = false;
  const messages = watch(root, { recursive: true, persistent: false }, (_, name) => {
    isAny ||= name === null || some.has(name);
  }).on('error', () => {}); // whoever listens after this finds out too
  await fewAtATime([...some], async (name) => {
    await promises.readdir(join(root, name)).catch(whyShut);
  });
  await new Promise((resolve) => {
    setTimeout(resolve, SOON);
  });
  messages.close();
  return isAny;
}

/** Opens every folder that a look goes through, unless a few of them tell that nobody would hear of it. Only for before somebody listens. */
export async function openAll(root: string): Promise<void> {
  const walk = new Walk(root);
  let isNeeded = false;
  for (let folders = ['']; folders.length > 0;) {
    isNeeded ||= folders.length >= FEW && (await isTold(root, folders));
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
