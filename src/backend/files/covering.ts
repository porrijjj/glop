/** What a review covers of the results that count: those its reviewer saw, and what only went on from them. */
import type { Result } from '#backend/rules/shapes.ts';
import { type Known, replacedBy } from './branches.ts';

export interface Judged {
  readonly id: string;
  readonly follows: readonly string[];
  /** Everything it says, to compare it with others. */
  readonly words: string;
}
export interface Found extends Judged {
  readonly result: Result;
}
/** What a reviewer saw. */
export type Seen = ReadonlySet<Known<Found>>;

/** What somebody saw in its place, or nothing when that was not there yet. */
export function asSeen(one: Known<Found>, saw: Seen): Known<Found>[] {
  const all = new Set([one]);
  // It also goes on with what is added here, each only once, however often branches were put together
  for (const each of all) if (!saw.has(each)) for (const other of replacedBy(each)) all.add(other);
  return [...all].filter((each) => saw.has(each));
}

/**
 * Whether somebody's wish for changes has ended because another result took the place of one that they saw, no matter which
 * of the two came first. An approval never ends: it counts whenever the results do.
 */
export const hasEnded = (last: readonly Known<Found>[], saw: Seen) =>
  last.some((one) => !saw.has(one) && asSeen(one, saw).length > 0);

/**
 * Whether somebody who saw these signed this one off. A pass that only took the place of what they signed off needs nobody
 * again, and one that took the place of a fail does.
 */
export const isSigned = (one: Known<Found>, saw: Seen): boolean => hasPassedSince(one, saw, false);

/** The same while no rule asks for it. Then nobody has to look at the first one either, as long as it passed. */
export const isQuiet = (one: Known<Found>, saw: Seen): boolean => hasPassedSince(one, saw, true);

/** Whether it and all that it goes back to passed, up to those that somebody saw. `canBegin` lets it go back to none of them. */
function hasPassedSince(one: Known<Found>, saw: Seen, canBegin: boolean): boolean {
  const all = new Set([one]);
  for (const each of all) {
    if (saw.has(each)) continue;
    const before = replacedBy(each);
    if (each.event.result.outcome !== 'pass' || (before.length === 0 && !canBegin)) return false;
    for (const other of before) all.add(other);
  }
  return true;
}

/** The validations whose every result is among these. A result that is missing covers nothing. */
export function covered(all: readonly Known<Found>[], isAmong: (one: Known<Found>) => boolean): string[] {
  const others = new Set(all.filter((one) => !isAmong(one)).map(({ event }) => event.result.validation));
  return [...new Set(all.map(({ event }) => event.result.validation))].filter((id) => !others.has(id));
}
