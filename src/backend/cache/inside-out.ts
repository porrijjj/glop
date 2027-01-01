/** In which order a share is worked out that records have because of what others inside them have for the same one. */
import { together } from '#backend/rules/graph.ts';
import { lookOf } from '#backend/rules/calculation.ts';
import { type Calculation, nameIn } from './calculation.ts';
import type { Database, Steps } from './database.ts';
import { LISTED, listed, OF_HOW, ofHow } from './naming.ts';
import { portionsOf } from './portions.ts';

export interface InsideOut {
  /** The items and all that hold them, up to the top. Each stands behind all that is inside it, or beside it in a loop. */
  readonly levels: readonly (readonly number[])[];
  readonly holdersOf: (item: number) => readonly number[];
  /** Whether each of two items is inside the other. */
  readonly inLoop: (one: number, other: number) => boolean;
}

/** Each of some items with one that looks at it. */
function holding(db: Database, one: Calculation, items: readonly number[]): [item: number, holder: number][] {
  if (one.from === 'itself') return [];
  return db.all(
    'by' in lookOf(one.from)
      ? `select naming.n, items.n from naming join items on items.id = named
          where property = ? and naming.n in ${LISTED} and ${OF_HOW}`
      : `select held.n, items.n from items as held join naming on named = held.id join items on items.n = naming.n
          where property = ? and held.n in ${LISTED} and ${OF_HOW}`,
    nameIn(one) ?? '',
    listed(items),
    ...ofHow(one),
  );
}

export function* insideOut(db: Database, all: readonly Calculation[], items: Iterable<number>): Steps<InsideOut> {
  const holders = new Map<number, number[]>();
  for (let next = new Set(items); next.size > 0;) {
    const found: [item: number, holder: number][] = [];
    for (const portion of portionsOf(next)) {
      for (const one of all) for (const pair of holding(db, one, portion)) found.push(pair);
      yield;
    }
    for (const item of next) holders.set(item, []);
    for (const [item, holder] of found) holders.get(item)?.push(holder);
    next = new Set(found.map(([, holder]) => holder).filter((holder) => !holders.has(holder)));
  }
  const groups = together(holders).toReversed();
  const groupOf = new Map(groups.flatMap((group) => group.map((item) => [item, group] as const)));
  const depths = new Map<readonly number[], number>();
  const levels: number[][] = [];
  for (const group of groups) {
    const depth = depths.get(group) ?? 0;
    const level = (levels[depth] ??= []);
    for (const item of group) level.push(item);
    for (const holder of group.flatMap((item) => holders.get(item) ?? [])) {
      const above = groupOf.get(holder);
      if (above && above !== group) depths.set(above, Math.max(depths.get(above) ?? 0, depth + 1));
    }
  }
  return {
    levels,
    holdersOf: (item) => holders.get(item) ?? [],
    inLoop: (one, other) => groupOf.has(one) && groupOf.get(one) === groupOf.get(other),
  };
}
