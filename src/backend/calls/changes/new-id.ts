import type { Changes } from '#backend/calls/does.ts';
import { copyRecord } from '#backend/files/copied.ts';
import { nameFor, whoseCopy } from '#backend/files/home.ts';
import { newId as made } from '#backend/files/ids.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './add.ts';
import { assetCalled } from './changeable.ts';
import { shownRecord } from './shown.ts';

export const newId: Changes<typeof calls.newId> = (now, takes, all) => {
  const { called = nameFor(takes.folder), id = made() } = takes;
  const before = addedBefore(now, takes.id, 'asset', called);
  if (before !== undefined) return shownRecord(before);
  const { folder, asset } = whoseCopy(all.root, takes.folder);
  copyRecord(all, assetCalled(now, asset), called, id);
  all.disown(folder, id, asset);
  return shownRecord(id);
};
