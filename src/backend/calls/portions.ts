/** Divides what a look found into portions, so that whoever wants something more urgent never waits for all of it. */
import type { Names } from '#backend/files/names.ts';
import { recordOf } from '#backend/files/places.ts';

/** So many records are taken in at once. */
const MANY = 200;

export interface Portion {
  readonly names: Names;
  /** How many records it is about. */
  readonly count: number;
}

/** All that is in the folder of one record stays together, and what is in none comes first, since that can matter to every record. */
export function portionsOf(names: Names): Portion[] {
  const all = Map.groupBy(names, ([place]) => recordOf(place) ?? '');
  const others = all.get('') ?? [];
  all.delete('');
  const records = [...all.values()];
  const portions = Array.from({ length: Math.ceil(records.length / MANY) }, (_, n) => {
    const some = records.slice(n * MANY, (n + 1) * MANY);
    return { names: new Map(some.flat()), count: some.length };
  });
  return others.length === 0 ? portions : [{ names: new Map(others), count: 0 }, ...portions];
}
