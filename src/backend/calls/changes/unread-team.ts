/** Keeps somebody from counting as nobody while the file that says who they are can't be read. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Problem } from '#backend/files/problems.ts';
import { userOf } from '#backend/files/read.ts';

/** `lost` are the files of users that nobody can read. Any of them can be theirs. */
export function refuseLost(called: string, lost: readonly Problem[]): void {
  if (lost.length === 0) return;
  const lines = lost.map(({ place, why }) => `${place}: ${why}`);
  throw new Refused(
    [`Could not determine whether ${called} is on the team because the following could not be read:`, ...lines].join(
      '\n',
    ),
  );
}

/** The same for the team of a project. */
export const refuseUnread = ({ setup: { lost } }: Now, called: string): void => {
  refuseLost(
    called,
    lost.filter(({ place }) => userOf(place) !== undefined),
  );
};
