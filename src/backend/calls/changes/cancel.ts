/** Cancels a record, and goes on with one that is canceled. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { goesThroughStages, type SavedStaged } from '#backend/files/read.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedBy, signedIfKnown } from './signed.ts';
import { refuseLostNote } from './with-note.ts';

/** The status of any record with stages that somebody canceled. */
export const CANCELED = { id: 'canceled', name: 'Canceled' };

/** Nobody can be named together with a status that leaves nothing to do. */
export function refuseNext({ assignee }: Pick<TakesOf<'move'>, 'assignee'>): void {
  if (assignee !== undefined)
    throw new Refused('Done and canceled work cannot have an assignee. Omit --assignee', 'assignee');
}

/** The same for whoever only names somebody. `name` is that of a task or a step. */
export const isOverFor = (name: string, status: string): Refused =>
  new Refused(`${name} is ${status} and cannot have an assignee`);

const isCanceled = ({ events }: SavedStaged) =>
  events.findLast(({ what }) => what === 'canceled' || what === 'resumed')?.what === 'canceled';

/** Nothing is canceled without a reason. */
export function reason(why: string | undefined): string {
  if (why === undefined) throw new Refused('Provide a reason for canceling');
  return why;
}

export function cancel(now: Before, saved: SavedStaged, takes: TakesOf<'move'>, all: Change): void {
  refuseNext(takes);
  const canceled = { what: 'canceled', who: signedBy(now, takes), why: reason(takes.note) } as const;
  const before = saved.events.findLast((event) => event.what === 'canceled')?.why;
  if (isCanceled(saved)) refuseLostNote(takes, before, saved.text.name, CANCELED.name);
  else all.happened(saved.place, canceled, takes.id);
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
