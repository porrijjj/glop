import type { Changes } from '#backend/calls/does.ts';
import { copyRecord } from '#backend/files/copied.ts';
import { nameFor, whoseCopy } from '#backend/files/home.ts';
import { newId as made } from '#backend/files/ids.ts';
import { namedIn } from '#backend/files/left-out.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './added-before.ts';
import { assetCalled } from './changeable.ts';
import { withLeftOut } from './shown.ts';

export const newId: Changes<typeof calls.newId> = (now, takes, all) => {
  const { called = nameFor(takes.folder), id = made() } = takes;
  const before = addedBefore(now, takes.id, 'asset', called);
  if (before !== undefined) return withLeftOut(before, []);
  const { folder, asset } = whoseCopy(all.root, takes.folder);
  const leftOut = copyRecord(all, assetCalled(now, asset), called, id);
  all.disown(folder, id, asset);
  return withLeftOut(id, namedIn(folder, leftOut));
};
