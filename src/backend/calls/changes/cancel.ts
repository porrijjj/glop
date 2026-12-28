/** Tells whether a record is canceled, and goes on with one that is. */
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { goesThroughStages, type SavedStaged } from '#backend/files/read.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedIfKnown } from './signed.ts';

export const isCanceled = ({ events }: SavedStaged) =>
  events.findLast(({ what }) => what === 'canceled' || what === 'resumed')?.what === 'canceled';

/** Nothing is canceled without a reason. */
export function reason(why: string | undefined): string {
  if (why === undefined) throw new Refused('Provide a reason for canceling');
  return why;
}

export const resume: Changes<typeof calls.resume> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  const { name } = saved.text;
  if (!goesThroughStages(saved))
    throw new Refused(`${name} has no stages. Use glopper move to change its status instead`);
  if (!isCanceled(saved)) throw new Refused(`${name} is not canceled`);
  all.happened(saved.place, { what: 'resumed', ...signedIfKnown(now, takes) });
  return shownRecord(saved.id);
};
