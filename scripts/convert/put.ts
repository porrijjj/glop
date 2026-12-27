/** Puts a converted project into its folder: all of it, or nothing. */
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Change } from '#backend/files/change.ts';
import { atOnce } from '#backend/files/flushed.ts';
import { fingerprint } from '#backend/files/ids.ts';
import { isProject, look } from '#backend/files/look.ts';
import { HOME, MARKER } from '#backend/files/places.ts';
import { writeAll } from '#backend/files/write.ts';
import type { New } from './lists.ts';
import { Wrong } from './old-files.ts';

type Made = Pick<New, 'files' | 'copies'>;

/** Whether a file says exactly what this conversion writes there. */
function isSame(root: string, { files, copies }: Made, place: string): boolean {
  const file = join(root, place);
  const [text, source] = [files.get(place), copies.get(place)];
  if (!existsSync(file)) return false;
  if (text !== undefined) return readFileSync(file, 'utf8') === text;
  return source !== undefined && fingerprint(file) === fingerprint(source);
}

const isInside = (place: string) => place.startsWith(`${HOME}/`);

/**
 * Refuses a project that has files of glopper which this conversion wouldn't write. Whether it has all of them already.
 */
export function isConverted(root: string, made: Made): boolean {
  const there = [...look(root).files.keys()];
  const [own] = isProject(root) ? [] : there.filter(isInside);
  if (own !== undefined)
    throw new Wrong(`This project has a folder ${HOME} of its own, with ${own} in it. Give it another name first`);
  const other = there.filter((place) => !isSame(root, made, place));
  const missing = [...made.files.keys(), ...made.copies.keys()].filter((place) => !existsSync(join(root, place)));
  if (other.length === 0 && (!isProject(root) || !missing.some(isInside))) return missing.length === 0;
  const wrong = other.some(isInside) || missing.some(isInside) ? [`${HOME}/`] : [];
  const names = [...wrong, ...other.filter((place) => !isInside(place))].join(' and ');
  const [first = missing[0]] = other;
  throw new Wrong(
    `There is another conversion already. It differs from what the old files say now, for example in ${first}. Delete ${names} if nobody has worked with it yet, and run this again`,
  );
}

/** Writes what isn't there yet, and keeps Git from changing the files of every asset. */
export function put(root: string, { files, copies }: Made): void {
  const isMissing = ([place]: readonly [string, string]) => !existsSync(join(root, place));
  const all = new Change(root);
  for (const [place, text] of files)
    if (basename(place) === MARKER) all.keep(dirname(place), (JSON.parse(text) as { readonly asset: string }).asset);
  const texts = [...files].filter(isMissing).map(([place, content]) => ({ place, content, before: undefined }));
  const pictures = [...copies]
    .filter(isMissing)
    .map(([place, source]) => ({ place, source, sha256: fingerprint(source) }));
  atOnce(writeAll(root, pictures, [...all.writes, ...texts]));
}
