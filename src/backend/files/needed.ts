/** Files that others need to be shown, such as the pictures of a model. */
import { posix } from 'node:path';
import type { Known } from './asked-for.ts';
import type { Change } from './change.ts';
import { isUnread, measuredAt } from './content.ts';
import { hasFile } from './file-at.ts';
import { type FileType, typeOf, workingCode, wrongWith } from './file-type.ts';
import { codeOf } from './shut.ts';
import { stumbled } from './stumbled.ts';
import { refusedAt } from './write.ts';

/** Such a path is written like an address, but one can have a percent sign that stands for itself. */
function plain(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Where a file lies that another one names, from the folder of the project like that one. */
export const placeBeside = (file: string, name: string): string => posix.join(posix.dirname(file), plain(name));

function namedIn(types: readonly FileType[], real: Known['real'], place: string): readonly string[] {
  const type = typeOf(types, place);
  const code = type && workingCode(type);
  if (!code) {
    if (type) for (const why of wrongWith(type)) stumbled(type, place, why);
    return [];
  }
  const file = real(place);
  if (file === undefined) return []; // not known yet
  if (typeof file !== 'string') throw refusedAt(place, file);
  try {
    return measuredAt(file, code)?.names ?? [];
  } catch (error) {
    if (isUnread(error)) throw refusedAt(place, { code: codeOf(error) });
    stumbled(type, place, error); // nobody is kept from attaching it by that
    return [];
  }
}

/** An empty folder is that of the project. */
const isInside = (folder: string, place: string) =>
  folder === '' ? !place.startsWith('../') : place.startsWith(`${folder}/`);

export interface Needed {
  readonly place: string;
  /** The file that needs it. */
  readonly by: string;
  readonly state: 'there' | 'missing' | 'outside';
}

/** All that these files need, also through another one, each once. Nothing looks at one that isn't in this folder, nor asks what it needs. */
export function neededBy(
  types: readonly FileType[],
  all: Pick<Change, 'root' | 'known'>,
  { places, folder }: { readonly places: readonly string[]; readonly folder: string },
): Needed[] {
  const seen = new Set(places);
  const found: Needed[] = [];
  const left = [...places];
  const stateOf = (place: string) => {
    if (!isInside(folder, place)) return 'outside';
    return hasFile(all, place) ? 'there' : 'missing';
  };
  for (const by of left)
    for (const name of namedIn(types, all.known.real, by)) {
      const place = placeBeside(by, name);
      if (seen.has(place)) continue;
      seen.add(place);
      const state = stateOf(place);
      found.push({ place, by, state });
      if (state === 'there') left.push(place);
    }
  return found;
}

/** What has to be attached with these files, so that a review covers all that it shows, in a sentence each. Places are from the folder of the project. */
export const lacking = (types: readonly FileType[], real: Known['real'], places: readonly string[]): string[] =>
  places.flatMap((place) =>
    namedIn(types, real, place)
      .map((name) => placeBeside(place, name))
      .filter((needed) => !places.includes(needed))
      .map((needed) => `${place} depends on ${needed}; attach it too`),
  );
