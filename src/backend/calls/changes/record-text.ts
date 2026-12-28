/** Saves what somebody says about an epic, a task, or an asset. */
import type { Before } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { assetWith } from './asset-text.ts';
import { checkAsset, extensionFor } from './checked.ts';
import type { Said } from './said.ts';
import { signedIfKnown } from './signed.ts';
import { taskWith } from './task-text.ts';

type Sets = ReturnType<typeof taskWith>['sets'];

function setAsset(now: Before, saved: SavedAsset, said: Said, all: Change): Sets {
  const here = extensionFor(now, saved);
  let sets: Sets = [];
  all.edit(formats.asset, textOf('assets', saved.place), (before) => {
    const { text, ...after } = assetWith(now, here, { ...saved, text: before }, said, saved.id);
    ({ sets } = after);
    checkAsset(now, here, { ...saved, text }, saved);
    return text;
  });
  return sets;
}

function setTask(now: Before, saved: SavedTask, said: Said, all: Change): Sets {
  let sets: Sets = [];
  all.edit(formats.task, textOf('tasks', saved.place), (before) => {
    const { text, ...after } = taskWith(now, { ...saved, text: before }, said, saved.id);
    ({ sets } = after);
    return text;
  });
  return sets;
}

type Who = Parameters<typeof signedIfKnown>[1];

export function setRecord(now: Before, saved: SavedAsset | SavedTask, said: Said, who: Who, all: Change): void {
  const sets = saved.kind === 'assets' ? setAsset(now, saved, said, all) : setTask(now, saved, said, all);
  for (const one of sets) all.happened(saved.kind, saved.place, { ...one, ...signedIfKnown(now, who) });
}
