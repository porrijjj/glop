/** Lists files of the project with a record. */
import { isAddress } from '#backend/rules/files.ts';
import { listedWithAsset } from './asset-files.ts';
import type { Change } from './change.ts';
import type { TaskEvent } from './events.ts';
import { fileAt } from './file-at.ts';
import { newId } from './ids.ts';
import { filesOf } from './places.ts';
import type { SavedAsset, SavedTask } from './read.ts';

/** How many folders all of these places are in together. */
function sharedBy(all: readonly string[]): number {
  const [first = [], ...others] = all.map((place) => place.split('/').slice(0, -1));
  const apart = first.findIndex((name, at) => others.some((one) => one[at] !== name));
  return apart < 0 ? first.length : apart;
}

/**
 * Files that somebody shows with a task. It gets a copy of its own of each, in the folder of the event with this ID. There
 * they lie to each other as they did, so a document still finds the pictures it shows. A place is from the folder of the
 * project, or an address.
 */
function listedWithTask(
  { place: record }: SavedTask,
  all: readonly string[],
  id: string,
  change: Change,
): ({ link: string } | { path: string })[] {
  const shared = sharedBy(all.filter((place) => !isAddress(place)));
  return all.map((place) => {
    if (isAddress(place)) return { link: place };
    const own = place.split('/').slice(shared, -1);
    const folder = [filesOf(record, id), ...own].join('/');
    return { path: change.copy(fileAt(change.root, place), folder).slice(record.length + 1) };
  });
}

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
  const files = places && listedWithTask(saved, places, id, all);
  return all.happened('tasks', saved.place, { ...said, ...(files && { files }) }, id);
}
