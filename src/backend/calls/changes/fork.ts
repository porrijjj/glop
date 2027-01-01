/** Adds new work that uses the first stages of other work, and goes on from there itself. */
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { forkedBefore } from './added-before.ts';
import { keepWith } from './add-staged.ts';
import { beginningOf } from './beginning-of-fork.ts';
import { nameOfFork } from './place-of-files.ts';
import { shownStaged } from './shown-step.ts';
import { stagedThere } from './staged-here.ts';
import { usableType } from './staged-type.ts';
import { takenBy } from './taken-by-fork.ts';

export const fork: Changes<typeof calls.fork> = (now, takes, all) => {
  const before = forkedBefore(now, takes);
  if (before !== undefined) return shownStaged(before);
  const origin = stagedThere(now, takes.name);
  const { here, type } = origin;
  const name = nameOfFork(type, takes);
  const begins = beginningOf(now, origin, takes.stage);
  const id = keepWith(now, usableType({ here, type }), { takes: { ...takes, name }, fork: begins }, all);
  return (after) => ({ ...shownStaged(id)(after), taken: takenBy(after, id, origin, begins) });
};
