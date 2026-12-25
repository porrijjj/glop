/** Finds files of an asset. They stay in its folder, and only a fingerprint says how each of them was. */
import { isAbsolute, join, relative, resolve } from 'node:path';
import { isAddress } from '#backend/rules/files.ts';
import { ATTRIBUTES } from './attributes.ts';
import type { Change } from './change.ts';
import { fileAt, hasFile, isFile } from './file-at.ts';
import { reachable } from './pieces.ts';
import { MARKER } from './places.ts';
import type { SavedAsset } from './read.ts';
import { NotSaved } from './write.ts';

/** These are how glop itself knows an asset, so nobody hands them in. */
const OWN = new Set([MARKER, ATTRIBUTES]);

/** Where the files of an asset are, with the last `/`. */
function folderOf({ folder, text }: SavedAsset): string {
  if (folder === undefined) throw new NotSaved(`Nobody knows where the files of ${text.name} are`);
  return folder === '' ? '' : `${folder}/`;
}

/**
 * A file of an asset by its path in the folder of that. Somebody can also name it from the folder of the project. It has to
 * be there, and one from somewhere else is refused.
 */
export function pathIn(saved: SavedAsset, place: string, root: string): string {
  const folder = folderOf(saved);
  const isThere = (one: string) => hasFile(root, one);
  const path = place.startsWith(folder) && isThere(place) ? place.slice(folder.length) : place;
  if (!isThere(folder + path) && isThere(place))
    throw new NotSaved(`${place} is not in ${saved.folder}, so put it there first`);
  fileAt(root, folder + path);
  if (OWN.has(path)) throw new NotSaved(`${path} belongs to glop, so leave it out`);
  return path;
}

/** The same with an asset. Its files stay in its folder. */
export function listedWithAsset(
  saved: SavedAsset,
  place: string,
  all: Change,
): { link: string } | { path: string; sha256: string } {
  if (isAddress(place)) return { link: place };
  const path = pathIn(saved, place, all.root);
  return { path, sha256: all.fingerprint(join(all.root, folderOf(saved) + path)) };
}

/** In the folder of an asset, for what shows how something looked and came from somewhere else. */
const EVIDENCE = 'evidence';

/** A file that shows what somebody saw. One from outside the folder of the asset is copied into it, and never over another. */
export function evidenceWith(saved: SavedAsset, place: string, all: Change): { path: string; sha256: string } {
  const { root } = all;
  const folder = folderOf(saved);
  const file = resolve(root, place);
  const inside = relative(root, file).replaceAll('\\', '/');
  const isElsewhere = isAbsolute(inside) || inside.startsWith('../');
  const own = [...(isElsewhere ? [] : [inside]), folder + place].find(
    (one) => one.startsWith(folder) && hasFile(root, one),
  );
  if (own !== undefined) {
    const path = pathIn(saved, own, root);
    return { path, sha256: all.fingerprint(join(root, folder + path)) };
  }
  if (!isElsewhere) fileAt(root, inside);
  if (!isFile(file)) throw new NotSaved(`There is no file ${place}`);
  const why = reachable.safeParse(file.replaceAll('\\', '/')).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  return { path: all.copy(file, folder + EVIDENCE).slice(folder.length), sha256: all.fingerprint(file) };
}
