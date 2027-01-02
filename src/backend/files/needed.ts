/** Files that others need to be shown, such as the pictures of a model. */
import { posix } from 'node:path';
import type { Known } from './asked-for.ts';
import { type Change, isSameFile } from './change.ts';
import { isUnread, measuredAt } from './content.ts';
import { hasFile } from './file-at.ts';
import { type FileType, typeOf, workingCode, wrongWith } from './file-type.ts';
import { path as listable } from './pieces.ts';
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

type Tell = (type: FileType, place: string, why: unknown) => void;

function namedAt(types: readonly FileType[], place: string, file: string, tell: Tell): readonly string[] {
  const type = typeOf(types, place);
  const code = type && workingCode(type);
  if (!code) {
    if (type) for (const why of wrongWith(type)) tell(type, place, why);
    return [];
  }
  try {
    return measuredAt(file, code)?.names ?? [];
  } catch (error) {
    if (isUnread(error)) throw refusedAt(place, { code: codeOf(error) });
    tell(type, place, error); // nobody is kept from attaching it by that
    return [];
  }
}

const quietly: Tell = () => {};

/** `isFollowed` is whether somebody also asks what another file needs that this one names. */
function namedIn(
  types: readonly FileType[],
  real: Known['real'],
  place: string,
  isFollowed: (place: string) => boolean = () => false,
): readonly string[] {
  const file = real(place, (by, at) => {
    if (typeof at !== 'string') return [];
    try {
      return namedAt(types, by, at, quietly)
        .map((name) => placeBeside(by, name))
        .filter(isFollowed);
    } catch {
      return []; // whoever needs to know that hears of it below
    }
  });
  if (file === undefined) return []; // not known yet
  if (typeof file !== 'string') throw refusedAt(place, file);
  return namedAt(types, place, file, stumbled);
}

/** An empty folder is that of the project. */
const isInside = (folder: string, place: string) =>
  folder === '' ? !place.startsWith('../') : place.startsWith(`${folder}/`);

export interface Needed {
  readonly place: string;
  /** The file that needs it. */
  readonly by: string;
  /** `called` is its name when that only differs in capitals, which isn't the same file on every computer. `wrong` is why nobody can attach what the other file says. */
  readonly state: 'there' | 'missing' | 'outside' | { readonly called: string } | { readonly wrong: string };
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
  const stateOf = (place: string): Needed['state'] => {
    if (!isInside(folder, place)) return 'outside';
    const wrong = listable.safeParse(place).error?.issues[0]?.message;
    if (wrong !== undefined) return { wrong };
    if (!hasFile(all, place)) return 'missing';
    const real = all.known.place(place);
    return typeof real === 'string' && real !== place && isSameFile(real, place)
      ? { called: posix.basename(real) }
      : 'there';
  };
  const isFollowed = (place: string) => isInside(folder, place);
  for (const by of left)
    for (const name of namedIn(types, all.known.real, by, isFollowed)) {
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
