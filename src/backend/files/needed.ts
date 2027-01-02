/** Files that others need to be shown, such as the pictures of a model. */
import type { Known } from './asked-for.ts';
import { aroundFile, isInside, type Its, type State, stateOf } from './beside.ts';
import type { FileType } from './file-type.ts';
import { placeBeside, quietly, realOf, saidAt } from './said-by-file.ts';
import { stumbled } from './stumbled.ts';
import { refusedAt } from './write.ts';

/** `isFollowed` is whether somebody also asks what another file needs that this one names. */
function namedIn(
  types: readonly FileType[],
  real: Known['real'],
  place: string,
  isFollowed: (place: string) => boolean = () => false,
): readonly string[] {
  const file = realOf(real)(place, (by, at) => {
    if (typeof at !== 'string') return [];
    try {
      return (saidAt(types, by, at, quietly).names ?? []).map((name) => placeBeside(by, name)).filter(isFollowed);
    } catch {
      return []; // whoever needs to know that hears of it below
    }
  });
  if (file === undefined) return []; // not known yet
  if (typeof file !== 'string') throw refusedAt(place, file);
  return saidAt(types, place, file, stumbled).names ?? [];
}

export interface Needed {
  readonly place: string;
  /** The file that needs it. */
  readonly by: string;
  readonly state: State;
}

/** All that these files need, also through another one, each once. Nothing looks at one that isn't in this folder, nor asks what it needs. */
export function neededBy(
  types: readonly FileType[],
  all: Its,
  { places, folder }: { readonly places: readonly string[]; readonly folder: string },
): Needed[] {
  const seen = new Set(places);
  const found: Needed[] = [];
  const left = [...places];
  for (const by of left) {
    const around = aroundFile(by, folder);
    const isFollowed = (place: string) => isInside(around, place);
    for (const name of namedIn(types, all.known.real, by, isFollowed)) {
      const place = placeBeside(by, name);
      if (seen.has(place)) continue;
      seen.add(place);
      const state = stateOf(all, around, place);
      found.push({ place, by, state });
      if (state === 'there') left.push(place);
    }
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
