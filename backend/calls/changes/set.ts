import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { calls } from '#calls/list.ts';
import { assetWith } from './asset-text.ts';
import { changeable } from './changeable.ts';
import { checkAsset, extensionFor } from './checked.ts';
import { shownRecord } from './shown.ts';
import { taskWith } from './task-text.ts';

export const set: Changes<typeof calls.set> = (now, { name, ...said }, all) => {
  if (Object.values(said).every((one) => one === undefined)) throw new Refused('Specify at least one field to update');
  const { saved } = changeable(now, name);
  if (saved.kind === 'assets') {
    const here = extensionFor(now, saved);
    all.edit(formats.asset, textOf('assets', saved.place), (before) => {
      const text = assetWith(now, here, before, said);
      checkAsset(now, here, { ...saved, text }, saved);
      return text;
    });
  } else all.edit(formats.task, textOf('tasks', saved.place), (text) => taskWith(now, text, said));
  return shownRecord(saved.id);
};
