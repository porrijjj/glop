import { goesThroughStages } from '#backend/files/read.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { taskNow } from '#backend/files/now.ts';
import type { calls } from '#calls/list.ts';
import { moveStaged, reason } from './cancel.ts';
import { changeable } from './changeable.ts';
import { choose } from './choose.ts';
import { shownRecord } from './shown.ts';
import { signedBy, signedIfKnown } from './signed.ts';

export const move: Changes<typeof calls.move> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  if (goesThroughStages(saved)) {
    moveStaged(now, saved, takes, all);
    return shownRecord(saved.id);
  }
  const { id: to, category } = choose(now.setup.statuses, takes.status, 'a status');
  const isOver = category === 'canceled';
  if (!isOver && takes.why !== undefined)
    throw new Refused('Only canceling takes a reason; write a comment for other status changes');
  const comment = isOver
    ? ({ what: 'commented', who: signedBy(now, takes), text: reason(takes.why) } as const)
    : undefined;
  if (taskNow(saved)?.status !== to) {
    all.happened(saved.place, { what: 'moved', to, ...signedIfKnown(now, takes) });
    if (comment) all.happened(saved.place, comment);
  }
  return shownRecord(saved.id);
};
