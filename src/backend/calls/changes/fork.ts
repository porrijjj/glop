import type { Changes } from '#backend/calls/does.ts';
import { inheritedFrom } from '#backend/files/fork.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './added-before.ts';
import { stagedThere } from './staged-here.ts';
import { filesOf, fixedBefore } from './fixed.ts';
import { folderOfFork, nameOfFork } from './place-of-fork.ts';
import { saveFork } from './save-fork.ts';
import { withLeftOut } from './shown.ts';
import { stageCalled } from './step-called.ts';

export const fork: Changes<typeof calls.fork> = (now, takes, all) => {
  const own = stagedThere(now, takes.name);
  const name = nameOfFork(own, takes);
  const before = addedBefore(now, takes.id, own.saved.type, name);
  if (before !== undefined) return withLeftOut(before, []);

  const stage = stageCalled(now, own, takes.stage);
  const steps = fixedBefore(own, stage);
  const folder = folderOfFork(all.root, own, takes);
  const inherited = inheritedFrom(own, own.saved, steps);
  const files = filesOf(own, steps, inherited.madeFrom);
  const { id, leftOut } = saveFork(now, own, { name, folder, stage, steps, inherited, files }, takes, all);
  return withLeftOut(id, leftOut);
};
