/** Lists files of the project with a record. */
import { isAbsolute } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isAddress } from '#backend/rules/files.ts';
import { listedWithAsset } from './asset-files.ts';
import type { Change } from './change.ts';
import type { TaskEvent } from './events.ts';
import { anyFileAt, placeInside } from './file-at.ts';
import { newId } from './ids.ts';
import { filesOf } from './places.ts';
import type { SavedAsset, SavedTask } from './read.ts';

/** The folders that each of these places is in, below the last one that all of them are in. */
function foldersOf(all: readonly string[]): Map<string, string[]> {
  const folders = all.map((place) => place.split('/').slice(0, -1));
  const [first = [], ...others] = folders;
  const apart = first.findIndex((name, at) => others.some((one) => one[at] !== name));
  const shared = apart < 0 ? first.length : apart;
  return new Map(all.map((place, at) => [place, folders[at]?.slice(shared) ?? []]));
}

/**
 * Files that somebody shows with a task. It gets a copy of its own of each, in the folder of the event with this ID. There
 * they lie to each other as they did, so a document still finds the pictures it shows. Those from outside of the project
 * only do so when all of them are below one of them, since the name of any other folder could say whose computer it was.
 * A place is from the folder of the project, a full path or an address.
 */
function listedWithTask(
  { place: record }: SavedTask,
  all: readonly string[],
  id: string,
  change: Change,
): ({ link: string } | { path: string })[] {
  const places = all.map((place) => (isAddress(place) ? place : (placeInside(change.root, place) ?? place)));
  const files = places.filter((place) => !isAddress(place));
  const inside = foldersOf(files.filter((place) => !isAbsolute(place)));
  const outside = foldersOf(files.filter((place) => isAbsolute(place)));
  const areBelowOne = [...outside.values()].some((folders) => folders.length === 0);
  return places.map((place) => {
    if (isAddress(place)) return { link: place };
    const own = inside.get(place) ?? (areBelowOne ? outside.get(place) : undefined) ?? [];
    const folder = [filesOf(record, id), ...own].join('/');
    return { path: change.copy(anyFileAt(change.root, place), folder).slice(record.length + 1) };
  });
}

type Said = Omit<Extract<TaskEvent, { what: 'commented' }>, 'files'>;
type Saved = SavedTask | SavedAsset;

const listedWith = (saved: Saved, all: readonly string[], id: string, change: Change) =>
  saved.kind === 'assets'
    ? all.map((place) => listedWithAsset(saved, place, change))
    : listedWithTask(saved, all, id, change);

/** Adds a comment with the files at these places, and returns its ID. */
export function commented(
  saved: Saved,
  { files: places, id = newId(), ...said }: Said & { readonly files?: readonly string[]; readonly id?: string },
  all: Change,
): string {
  const files = places && listedWith(saved, places, id, all);
  return all.happened(saved.kind, saved.place, { ...said, ...(files && { files }) }, id);
}

/** Whether a comment that is saved shows exactly the files at these places, as they are now, and offers the same replies. */
export function showsSame(
  saved: Saved,
  { id, files = [], buttons }: Pick<Said, 'buttons'> & { readonly id: string; readonly files?: readonly unknown[] },
  now: { readonly files?: readonly string[] | undefined; readonly buttons?: Said['buttons'] | undefined },
  all: Change,
): boolean {
  const listed = listedWith(saved, now.files ?? [], id, all);
  return isDeepStrictEqual([files, buttons], [listed, now.buttons]);
}
