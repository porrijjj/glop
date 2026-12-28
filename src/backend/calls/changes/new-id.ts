import type { Changes } from '#backend/calls/does.ts';
import { copyRecord } from '#backend/files/copied.ts';
import { nameFor, whoseCopy } from '#backend/files/home.ts';
import { newId as made } from '#backend/files/ids.ts';
import { namedIn } from '#backend/files/left-out.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './added-before.ts';
import { stagedCalled } from './changeable.ts';
import { withLeftOut } from './shown.ts';

export const newId: Changes<typeof calls.newId> = (now, takes, all) => {
  const { called = nameFor(takes.folder), id = made() } = takes;
  const before = addedBefore(now, takes.id, 'asset', called);
  if (before !== undefined) return withLeftOut(before, []);
  const { folder, work } = whoseCopy(all.root, takes.folder);
  const leftOut = copyRecord(all, stagedCalled(now, work), called, id);
  all.disown(folder, id, work);
  return withLeftOut(id, namedIn(folder, leftOut));
};
