/** Finds files of a record. They stay in its folder, and only a fingerprint says how each of them was. */
import { basename, isAbsolute, join } from 'node:path';
import { isAddress } from '#backend/rules/files.ts';
import { nameOf } from '#backend/rules/type-names.ts';
import { ATTRIBUTES } from './attributes.ts';
import type { Change } from './change.ts';
import { anyFileAt, hasFile, placeInside, refuseUnlisted } from './file-at.ts';
import { formerly, MARKER } from './places.ts';
import type { SavedStaged } from './read.ts';
import { NotSaved } from './write.ts';

/** These are how Glopper itself knows a record with stages, so nobody attaches them. */
const OWN = [MARKER, ATTRIBUTES];

/** Where the files of a record are, with the last `/`. */
function folderOf({ folder, text }: SavedStaged): string {
  if (folder === undefined) throw new NotSaved(`Cannot find the ${nameOf(text.type)} folder for ${text.name}`);
  return folder === '' ? '' : `${folder}/`;
}

/**
 * A file of a record by its path in the folder of that. Somebody can also name it from the folder of the project. It has to
 * be there, and one from somewhere else is refused. A full path is always one from somewhere else, such as a worktree.
 */
export function pathIn(saved: SavedStaged, place: string, all: Pick<Change, 'root' | 'known'>): string {
  const folder = folderOf(saved);
  if (isAbsolute(place)) {
    const own = join(all.root, saved.folder ?? '').replaceAll('\\', '/');
    anyFileAt(all, place);
    throw new NotSaved(`${place} is outside ${own}. Move it into that folder first`);
  }
  const isThere = (one: string) => hasFile(all, one);
  const path = place.startsWith(folder) && isThere(place) ? place.slice(folder.length) : place;
  if (!isThere(folder + path) && isThere(place))
    throw new NotSaved(`${place} is outside ${saved.folder}. Move it into that folder first`);
  refuseUnlisted(all, folder + path);
  const own = OWN.map((name) => all.known.place(folder + name));
  const real = all.known.place(folder + path);
  if (real !== undefined && own.includes(real))
    throw new NotSaved(`${path} is managed by Glopper and cannot be listed`);
  return path;
}

/** The same with a record with stages. Its files stay in its folder. */
export function listedWithStaged(
  saved: SavedStaged,
  place: string,
  all: Change,
): { link: string } | { path: string; sha256: string } {
  if (isAddress(place)) return { link: place };
  const path = pathIn(saved, place, all);
  return { path, sha256: all.fingerprint(folderOf(saved) + path) };
}

/** These files of a record with what is in them right now. */
export const printed = <Of extends { readonly path: string }>(
  saved: SavedStaged,
  files: readonly Of[],
  all: Change,
): (Of & { readonly sha256: string })[] =>
  files.map((file) => ({ ...file, sha256: all.fingerprint(folderOf(saved) + file.path) }));

/** What is in these files right now, by the path of each. Nobody knows it of one that is gone, and of a link. */
export const contentsOf = (saved: SavedStaged, places: readonly string[], all: Change): Record<string, string> => {
  if (saved.folder === undefined) return {};
  const files = places.flatMap((path) => (isAddress(path) || !hasFile(all, folderOf(saved) + path) ? [] : { path }));
  return Object.fromEntries(printed(saved, files, all).map(({ path, sha256 }) => [path, sha256]));
};

/** A file that lies in the folder of the record, as it is now. None for one from anywhere else. */
export function ownFile(saved: SavedStaged, place: string, all: Change): { path: string; sha256: string } | undefined {
  if (saved.folder === undefined) return undefined;
  const folder = folderOf(saved);
  const inside = placeInside(all.root, place);
  const own =
    inside === undefined
      ? undefined
      : [inside, folder + place].find((one) => one.startsWith(folder) && hasFile(all, one));
  if (own === undefined) return undefined;
  const path = pathIn(saved, own, all);
  return { path, sha256: all.fingerprint(folder + path) };
}

/** In the folder of a record, for what shows how something looked and came from somewhere else. */
const EVIDENCE = 'evidence';

/** A file that shows what somebody saw. One from outside the folder of the record is copied into it, and never over another. */
export function evidenceWith(
  saved: SavedStaged,
  place: string,
  all: Change,
): { path: string; sha256: string; name?: string } {
  const folder = folderOf(saved);
  const own = ownFile(saved, place, all);
  if (own) return own;
  const file = anyFileAt(all, place);
  const into = folder + EVIDENCE;
  return {
    path: all.copy(file, into).slice(folder.length),
    sha256: all.fingerprint(file),
    ...formerly(into, basename(file)),
  };
}
