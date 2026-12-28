import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import type { calls } from '#calls/list.ts';
import { setAsset } from './asset-text.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { taskWith } from './task-text.ts';
import { NO_INSTRUCTIONS, setUser } from './user-text.ts';

export const set: Changes<typeof calls.set> = (now, { name, ...said }, all) => {
  if (Object.values(said).every((one) => one === undefined)) throw new Refused('Specify at least one field to update');
  const user = setUser(now, name, said, all);
  if (user !== null) return shownRecord(user);
  const { instructions, ...others } = said;
  if (instructions !== undefined) throw new Refused(NO_INSTRUCTIONS);
  const { saved } = changeable(now, name);
  if (saved.kind === 'assets') setAsset(now, saved, others, all);
  else all.edit(formats.task, textOf('tasks', saved.place), (text) => taskWith(now, text, others, saved.id));
  return shownRecord(saved.id);
};
