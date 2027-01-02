/** Lists files of the project with a record. */
import { basename, isAbsolute } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isAddress } from '#backend/rules/files.ts';
import { ownFile } from './staged-files.ts';
import type { Change } from './change.ts';
import { foldersWith } from './copied-folder.ts';
import type { ByHandEvent } from './events.ts';
import { anyFileAt, placeInside } from './file-at.ts';
import { filesOf, formerly, hasRoom } from './places.ts';
import { goesThroughStages, type SavedRecord as Saved, withPlace } from './read.ts';

/** The folders that each of these places is in, below the last one that all of them are in. */
function foldersOf(all: readonly string[]): Map<string, string[]> {
  const folders = all.map((place) => place.split('/').slice(0, -1));
  const [first = [], ...others] = folders;
  const apart = first.findIndex((name, at) => others.some((one) => one[at] !== name));
  const shared = apart < 0 ? first.length : apart;
  return new Map(all.map((place, at) => [place, folders[at]?.slice(shared) ?? []]));
}

interface Placed {
  path: string;
  sha256?: string;
}
type Listed = { link: string } | (Placed & { name?: string; needed?: readonly Placed[] });

/**
 * Files that somebody shows with a record. It gets a copy of its own of each, in the folder of the event with this ID. There
 * they lie to each other as they did, so a document still finds the pictures it shows. Those from outside of the project
 * only do so when all of them are below one of them, since the name of any other folder could say whose computer it was.
 * A place is from the folder of the project, a full path or an address. One whose folders are too long for Git lies without
 * them, and one with a shorter name than it had says that one.
 */
function copiedTo({ place: record }: Saved, all: readonly string[], id: string, change: Change): Listed[] {
  const places = all.map((place) => (isAddress(place) ? place : (placeInside(change.root, place) ?? place)));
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

type Said = Omit<Extract<ByHandEvent, { what: 'commented' }>, 'files'>;

/** Each in the place where somebody named it. */
function listedWith(saved: Saved, all: readonly string[], id: string, change: Change): Listed[] {
  const own = new Map<string, Listed | undefined>(foldersWith(saved, all, id, change));
  if (goesThroughStages(saved))
    for (const place of all) if (!own.has(place) && !isAddress(place)) own.set(place, ownFile(saved, place, change));
  const others = all.filter((place) => !own.get(place));
  const copies = new Map(copiedTo(saved, others, id, change).map((file, at) => [others[at], file]));
  return all.flatMap((place) => own.get(place) ?? copies.get(place) ?? []);
}

export interface Shows {
  /** Their places. */
  readonly files?: readonly string[] | undefined;
  /** The full paths of those that the page brought, which get a copy side by side. */
  readonly added?: readonly string[] | undefined;
}

function shownWith(saved: Saved, { files, added = [] }: Shows, id: string, change: Change): Listed[] {
  const folder = filesOf(saved.place, id);
  const copies = added.map((place) =>
    Object.assign(
      { path: change.copy(place, folder).slice(saved.place.length + 1) },
      formerly(folder, basename(place)),
    ),
  );
  return [...listedWith(saved, files ?? [], id, change), ...copies];
}

/** Adds a comment with these files, and returns its ID. */
export function commented(
  saved: Saved,
  { files: places, added, id: own, ...said }: Said & Shows & { readonly id?: string },
  all: Change,
): string {
  const id = own ?? all.newId();
  const files = (places ?? added) && shownWith(saved, { files: places, added }, id, all);
  return all.happened(saved.place, { ...said, ...(files && { files }) }, id);
}

/** Whether a comment that is saved shows exactly these files, as they are now, and asks the same. */
export function showsSame(
  saved: Saved,
  { id, files = [], question }: Pick<Said, 'question'> & { readonly id: string; readonly files?: readonly unknown[] },
  { question: asked, ...shows }: Shows & { readonly question?: Said['question'] | undefined },
  all: Change,
): boolean {
  const listed = shownWith(saved, shows, id, all).map((file) =>
    goesThroughStages(saved) ? withPlace(file, saved.place) : file,
  );
  return isDeepStrictEqual([files, question], [listed, asked]);
}
