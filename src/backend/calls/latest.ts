/** Lets a change go only by files as they are now. The system names some of them late, such as one that a program still holds open. */
import type { Now } from '#backend/cache/now.ts';
import { isOther } from '#backend/cache/unsaid.ts';
import type { Names } from '#backend/files/names.ts';

/** Nothing was saved, because these files are others than what was taken in. */
export class Outdated extends Error {
  override name = 'Outdated';
  readonly names: Names;

  constructor(places: Iterable<string>) {
    super();
    this.names = new Map(Array.from(places, (place) => [place, true]));
  }
}

/** What was decided by a file that is another one by now counts for nothing, also when it was to refuse. */
export function byLatest<Of>(now: Now, work: (now: Now) => Of): Of {
  const others = new Set<string>();
  const known = new Map<string, ReturnType<Now['look']>>(); // it asks about each a few times
  const look = (place: string) => {
    if (!known.has(place)) {
      if (isOther(now, place)) others.add(place);
      known.set(place, now.look(place));
    }
    return known.get(place);
  };
  try {
    return work({ ...now, look, others: { ...now.others, look } });
  } finally {
    // oxlint-disable-next-line no-unsafe-finally -- it is meant to take the place of whatever came out
    if (others.size > 0) throw new Outdated(others);
  }
}
