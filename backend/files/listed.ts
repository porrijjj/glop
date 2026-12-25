/** Lists files of the project with a record. */
import { isAddress } from '#backend/rules/files.ts';
import { listedWithAsset } from './asset-files.ts';
import type { Change } from './change.ts';
import type { TaskEvent } from './events.ts';
import { fileAt } from './file-at.ts';
import { newId } from './ids.ts';
import { filesOf } from './places.ts';
import type { SavedAsset, SavedTask } from './read.ts';

/**
 * Files that somebody shows with a task. It gets a copy of its own of each, in the folder of the event with this ID, or of a
 * new one for the task itself. `place` is from the folder of the project, or an address.
 */
const listedWithTask = (
  { place: record }: SavedTask,
  place: string,
  id: string,
  all: Change,
): { link: string } | { path: string } =>
  isAddress(place)
    ? { link: place }
    : { path: all.copy(fileAt(all.root, place), filesOf(record, id)).slice(record.length + 1) };

type Said = Omit<Extract<TaskEvent, { what: 'commented' }>, 'files'>;

/** Adds a comment with the files at these places, and returns its ID. */
export function commented(
  saved: SavedTask | SavedAsset,
  { files: places, id = newId(), ...said }: Said & { readonly files?: readonly string[]; readonly id?: string },
  all: Change,
): string {
  if ('parts' in saved) {
    const files = places?.map((place) => listedWithAsset(saved, place, all.root));
    return all.happened('assets', saved.place, { ...said, ...(files && { files }) }, id);
  }
  const files = places?.map((place) => listedWithTask(saved, place, id, all));
  return all.happened('tasks', saved.place, { ...said, ...(files && { files }) }, id);
}
