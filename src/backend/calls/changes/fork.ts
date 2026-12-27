import type { Changes } from '#backend/calls/does.ts';
import { Inherited } from '#backend/files/fork.ts';
import { homeBeside, nameFor } from '#backend/files/home.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './add.ts';
import { assetThere } from './asset-here.ts';
import { filesOf, fixedBefore } from './fixed.ts';
import { saveFork } from './save-fork.ts';
import { withLeftOut } from './shown.ts';
import { stageCalled } from './step-called.ts';

export const fork: Changes<typeof calls.fork> = (now, takes, all) => {
  const { called: name = nameFor(takes.folder) } = takes;
  const before = addedBefore(now, takes.id, 'asset', name);
  if (before !== undefined) return withLeftOut(before, []);

  const own = assetThere(now, takes.name);
  const stage = stageCalled(now, own, takes.stage);
  const steps = fixedBefore(own, stage);
  const folder = homeBeside(all.root, takes.folder, own.saved.folder);
  const inherited = new Inherited(own, own.saved, steps);
  const fixed = new Set(steps.map((step) => step.stage));
  const files = filesOf(own, steps, inherited.madeFrom);
  const { id, leftOut } = saveFork(now, own, { name, folder, stage, fixed, inherited, files }, takes, all);
  return withLeftOut(id, leftOut);
};
