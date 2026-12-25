/** Lists files of the project with a record. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { isAddress } from '#backend/rules/files.ts';
import type { Change } from './change.ts';
import type { TaskEvent } from './events.ts';
import { fingerprint, newId } from './ids.ts';
import { path as listable } from './pieces.ts';
import { filesOf } from './places.ts';
import type { SavedAsset, SavedTask } from './read.ts';
import { NotSaved } from './write.ts';

/** Where a file is on this computer. Refuses one that isn't there, and one of Git. */
function fileAt(root: string, place: string): string {
  const file = join(root, place);
  const why = listable.safeParse(place).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (statSync(file, { throwIfNoEntry: false })?.isFile() !== true) throw new NotSaved(`There is no file ${place}`);
  return file;
}

interface Link {
  link: string;
}

/**
 * Files that somebody shows with a task. It gets a copy of its own of each, in the folder of the event with this ID, or of a
 * new one for the task itself. `place` is from the folder of the project, or an address.
 */
const listedWithTask = (
  { place: record }: SavedTask,
  place: string,
  id: string,
  all: Change,
): Link | { path: string } =>
  isAddress(place)
    ? { link: place }
    : { path: all.copy(fileAt(all.root, place), filesOf(record, id)).slice(record.length + 1) };

/** The same with an asset. Its files stay in its folder, so one from somewhere else is refused. */
function listedWithAsset(
  { folder, text }: SavedAsset,
  place: string,
  all: Change,
): Link | { path: string; sha256: string } {
  if (isAddress(place)) return { link: place };
  const sha256 = fingerprint(fileAt(all.root, place));
  if (folder === undefined) throw new NotSaved(`Nobody knows where the files of ${text.name} are`);
  const start = folder === '' ? '' : `${folder}/`;
  if (!place.startsWith(start)) throw new NotSaved(`${place} is not in ${folder}, so put it there first`);
  return { path: place.slice(start.length), sha256 };
}

type Said = Omit<Extract<TaskEvent, { what: 'commented' }>, 'files'>;

/** Adds a comment with the files at these places, and returns its ID. */
export function commented(
  saved: SavedTask | SavedAsset,
  { files: places, id = newId(), ...said }: Said & { readonly files?: readonly string[]; readonly id?: string },
  all: Change,
): string {
  if ('parts' in saved) {
    const files = places?.map((place) => listedWithAsset(saved, place, all));
    return all.happened('assets', saved.place, { ...said, ...(files && { files }) }, id);
  }
  const files = places?.map((place) => listedWithTask(saved, place, id, all));
  return all.happened('tasks', saved.place, { ...said, ...(files && { files }) }, id);
}
