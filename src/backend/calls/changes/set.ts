import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { ofBoth, setOnOthers } from './of-both.ts';
import { setRecord } from './record-text.ts';
import { shownRecord } from './shown.ts';
import { NO_INSTRUCTIONS, setUser } from './user-text.ts';

export const set: Changes<typeof calls.set> = (now, { name, ...said }, all) => {
  const { by: _, info: _info, ...asks } = said;
  if (Object.values(asks).every((one) => one === undefined)) throw new Refused('Specify at least one field to update');
  const other = setOnOthers(now, name, asks, all);
  if (other !== undefined) return shownRecord(other);
  const { properties } = asks;
  const asked = { ...asks, ...(properties && { properties: ofBoth(now, name, properties, all) }) };
  const user = setUser(now, name, asked, all);
  if (user !== null) return shownRecord(user);
  const { instructions, ...others } = asked;
  if (instructions !== undefined) throw new Refused(NO_INSTRUCTIONS);
  const { saved } = changeable(now, name);
  setRecord(now, saved, others, said, all);
  return shownRecord(saved.id);
};
