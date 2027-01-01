import type { Changes } from '#backend/calls/does.ts';
import { copyRecord } from '#backend/files/copied.ts';
import { nameFor, whoseCopy } from '#backend/files/home.ts';
import { namedIn } from '#backend/files/left-out.ts';
import { nestsWork } from '#backend/rules/definitions.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './added-before.ts';
import { inFolderCalled } from './changeable.ts';
import { withLeftOut } from './shown.ts';

export const newId: Changes<typeof calls.newId> = (now, takes, all) => {
  const { called = nameFor(takes.folder), id = all.newId() } = takes;
  const before = addedBefore(now, takes.id, 'asset', called);
  if (before !== undefined) return withLeftOut(before, []);
  const { folder, work } = whoseCopy(all, takes.folder);
  const without = idsOf(now.setup.properties.withOwn.filter(nestsWork));
  const leftOut = copyRecord(all, inFolderCalled(now, work), { name: called, id, without });
  all.disown(folder, id, work);
  return withLeftOut(id, namedIn(folder, leftOut));
};
