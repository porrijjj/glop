/** Cancels a record, or goes on with it. Everywhere else its status follows from its files and reviews. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { goesThroughStages, type SavedStaged } from '#backend/files/read.ts';
import { isCalled } from '#backend/rules/names.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedBy, signedIfKnown } from './signed.ts';

const CANCELED = { id: 'canceled', name: 'Canceled' };

const isCanceled = ({ events }: SavedStaged) =>
  events.findLast(({ what }) => what === 'canceled' || what === 'resumed')?.what === 'canceled';

/** Nothing is canceled without a reason. */
export function reason(why: string | undefined): string {
  if (why === undefined) throw new Refused('Provide a reason for canceling');
  return why;
}

/** Somebody can only cancel it. */
export function moveStaged(now: Before, saved: SavedStaged, takes: TakesOf<'move'>, all: Change): void {
  if (!isCalled(takes.status, CANCELED))
    throw new Refused(
      `${saved.text.name} is ${aRecord(saved.type)}; its status is computed from its files and reviews and can only be set to canceled`,
    );
  const canceled = { what: 'canceled', who: signedBy(now, takes), why: reason(takes.why) } as const;
  if (!isCanceled(saved)) all.happened(saved.place, canceled);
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
