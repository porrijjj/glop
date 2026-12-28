/** Takes all that is left to do from a user. What is over keeps who did it. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { fitsIn } from '#backend/rules/filters.ts';
import { categoryOfStep } from '#backend/rules/statuses.ts';
import { assetHere, planned, titleOf } from './asset-here.ts';
import { changeable } from './changeable.ts';
import { signedIfKnown } from './signed.ts';
import { addEvent } from './step-event.ts';

const isOpen = fitsIn({ 'status-category': 'open' });

type Signed = Pick<TakesOf<'archiveUser'>, 'by' | 'info'>;

function fromSteps(now: Before, asset: string, user: string, takes: Signed, all: Change): void {
  const own = assetHere(now, asset);
  for (const [key, step] of planned(own)) {
    const workflow = own.stands?.get(key)?.workflow;
    if (workflow === undefined || isOver(categoryOfStep(workflow)) || own.history.assignee(key)?.by !== user) continue;
    const event = { what: 'assigned', ...signedIfKnown(now, takes), step: key, to: null } as const;
    addEvent(now, { ...own, key, step, title: titleOf(own, step) }, { event, id: undefined, fresh: [] }, all);
  }
}

/** Gives the IDs of the epics, tasks and assets that they were assigned to. */
export function unassign(now: Before, user: string, takes: Signed, all: Change): string[] {
  const { items } = now;
  const open = items.assignedTo(user).filter((item) => isOpen((property) => items.facts(item).get(property) ?? []));
  return open.map((item) => {
    const { saved } = changeable(now, items.record(item).id);
    if (goesThroughStages(saved)) fromSteps(now, saved.id, user, takes, all);
    else {
      const set = { what: 'set', property: 'assignee', value: null } as const;
      all.happened(saved.place, { ...set, ...signedIfKnown(now, takes) });
    }
    return saved.id;
  });
}
