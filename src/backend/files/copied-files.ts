/** Copies the files that somebody shows with a record. */
import { basename, isAbsolute } from 'node:path';
import { isAddress } from '#backend/rules/files.ts';
import type { Change } from './change.ts';
import { anyFileAt, inFull, placeInside } from './file-at.ts';
import { filesOf, formerly, hasRoom } from './places.ts';
import type { SavedRecord as Saved } from './read.ts';

/** The folders that each of these places is in, below the last one that all of them are in. */
function foldersOf(all: readonly string[]): Map<string, string[]> {
  const folders = all.map((place) => place.split('/').slice(0, -1));
  const [first = [], ...others] = folders;
  const apart = first.findIndex((name, at) => others.some((one) => one[at] !== name));
  const shared = apart < 0 ? first.length : apart;
  return new Map(all.map((place, at) => [place, folders[at]?.slice(shared) ?? []]));
}

type Copied = { link: string } | { path: string; name?: string };

/**
 * Files that somebody shows with a record. It gets a copy of its own of each, in the folder of the event with this ID. There
 * they lie to each other as they did, so a document still finds the pictures it shows. Those from outside of the project
 * only do so when all of them are below one of them, since the name of any other folder could say whose computer it was.
 * A place is from the folder of the project, a full path or an address. One whose folders are too long for Git lies without
 * them, and one with a shorter name than it had says that one.
 */
export function copiedTo({ place: record }: Saved, all: readonly string[], id: string, change: Change): Copied[] {
  const places = all.map((called) => {
    const place = inFull(change, called);
    return isAddress(place) ? place : (placeInside(change.root, place) ?? place);
  });
  const files = places.filter((place) => !isAddress(place));
  const inside = foldersOf(files.filter((place) => !isAbsolute(place)));
  const outside = foldersOf(files.filter((place) => isAbsolute(place)));
  const areBelowOne = [...outside.values()].some((folders) => folders.length === 0);
  return places.map((place) => {
    if (isAddress(place)) return { link: place };
    const own = inside.get(place) ?? (areBelowOne ? outside.get(place) : undefined) ?? [];
    const deep = [filesOf(record, id), ...own].join('/');
    const name = basename(place);
    const folder = hasRoom(deep, name) ? deep : filesOf(record, id);
    const path = change.copy(anyFileAt(change, place), folder).slice(record.length + 1);
    return Object.assign({ path }, formerly(folder, name));
  });
}

/** The same for those that the page brought, by their full paths. They lie side by side. */
export function copiedBeside({ place: record }: Saved, added: readonly string[], id: string, change: Change): Copied[] {
  const folder = filesOf(record, id);
  return added.map((place) =>
    Object.assign({ path: change.copy(place, folder).slice(record.length + 1) }, formerly(folder, basename(place))),
  );
}
