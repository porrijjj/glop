/** Reads files and folders, a few at a time. */
import { promises } from 'node:fs';
import { join } from 'node:path';
import { fewAtATime } from '#backend/files/few.ts';
import type { Mark } from '#backend/files/look.ts';
import { codeOf, isGone } from '#backend/files/shut.ts';
import type { NotRead } from '#backend/storage/storage.ts';
import { inTurn } from './reads.ts';
import { markOf } from './walk.ts';

const notRead = (error: unknown): NotRead => ({ code: codeOf(error) });

export async function marksAt(root: string, places: readonly string[]): Promise<ReadonlyMap<string, Mark>> {
  const marks = new Map<string, Mark>();
  await fewAtATime(places, async (place) => {
    const file = await promises.stat(join(root, place)).catch(() => null);
    if (file) marks.set(place, markOf(file));
  });
  return marks;
}

export async function namesIn(
  root: string,
  folders: readonly string[],
): Promise<ReadonlyMap<string, readonly string[] | NotRead>> {
  const inside = new Map<string, readonly string[] | NotRead>();
  await fewAtATime(folders, async (folder) => {
    const names = await promises.readdir(join(root, folder)).catch(notRead);
    if (!('code' in names && isGone(names))) inside.set(folder, names);
  });
  return inside;
}

export async function contentsAt(
  root: string,
  places: readonly string[],
): Promise<ReadonlyMap<string, Buffer | NotRead>> {
  const contents = new Map<string, Buffer | NotRead>();
  await fewAtATime(places, async (place) => {
    contents.set(place, await inTurn(join(root, place), (file) => promises.readFile(file)).catch(notRead));
  });
  return contents;
}

export async function textsAt(root: string, places: readonly string[]): Promise<ReadonlyMap<string, string | NotRead>> {
  const texts = new Map<string, string | NotRead>();
  await fewAtATime(places, async (place) => {
    texts.set(place, await inTurn(join(root, place), (file) => promises.readFile(file, 'utf8')).catch(notRead));
  });
  return texts;
}
