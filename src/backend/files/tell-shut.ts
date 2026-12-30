/** Says what nobody can look into. */
import * as places from './places.ts';
import { notOpen, type Problems } from './problems.ts';

interface Seen {
  readonly places: ReadonlyMap<string, unknown>;
  readonly shut: ReadonlyMap<string, string>;
}

/** What can be the folder of a record that no folder says is its own, one sentence each. */
export const canBeIts = ({ shut }: Seen): string[] =>
  [...shut]
    .filter(([place]) => !places.isIn(place, places.HOME))
    .map(([place, code]) => `${places.sayFolder(place)}: ${notOpen(code)}`);

/**
 * A record says so itself, and so does whoever reads a file that all of them share, unless what it says is known. Any other
 * folder only counts when there is something of Glopper in it, or can be: while a record `isLost`, any of them can be its
 * folder.
 */
export function tellShut(
  { places: known, shut }: Seen,
  records: ReadonlySet<string>,
  isLost: boolean,
  problems: Problems,
): void {
  for (const [place, code] of shut) {
    if (places.settingAt(place) === place && !known.has(place)) continue;
    const isOurs =
      isLost || places.isAlong(place, places.HOME) || [...known.keys()].some((one) => places.isIn(one, place));
    if (!isOurs || records.has(places.recordOf(`${place}/`) ?? '')) continue;
    problems.add(places.sayFolder(place), notOpen(code));
  }
}
