/** Keeps somebody from counting as nobody while the file that says who they are can't be read. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Problem } from '#backend/files/problems.ts';
import { userOf } from '#backend/files/read.ts';
import { refuseArchived } from './archived.ts';

/** `lost` are the files of users that nobody can read. Any of them can be theirs. */
export function whyLost(called: string, lost: readonly Problem[]): string | undefined {
  if (lost.length === 0) return undefined;
  const lines = lost.map(({ place, why }) => `${place}: ${why}`);
  return [
    `Could not determine whether ${called} is on the team because the following could not be read:`,
    ...lines,
  ].join('\n');
}

export function refuseLost(called: string, lost: readonly Problem[]): void {
  const why = whyLost(called, lost);
  if (why !== undefined) throw new Refused(why);
}

/** The files of users in a project that nobody can read. */
export const lostUsers = ({ setup: { lost } }: Pick<Now, 'setup'>): readonly Problem[] =>
  lost.filter(({ place }) => userOf(place) !== undefined);

/** The same for the team of a project, and for somebody who was on it. */
export const refuseGone = (now: Now, called: string): void => {
  refuseArchived(now, called);
  refuseLost(called, lostUsers(now));
};
