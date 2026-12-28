import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { taskNow } from '#backend/files/now.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { reason } from './cancel.ts';
import { choose } from './choose.ts';
import { signedBy, signedIfKnown } from './signed.ts';

export const NO_REASON = 'Only canceling takes a reason; write a comment for other status changes';

/** Moves an epic or a task to any status of the project. Canceling one takes a reason, which is then a comment. */
export function moveTask(now: Before, saved: SavedTask, takes: TakesOf<'move'>, all: Change): void {
  const { id: to, category } = choose(now.setup.statuses, takes.status, 'a status');
  const isOver = category === 'canceled';
  if (!isOver && takes.why !== undefined) throw new Refused(NO_REASON);
  const comment = isOver
    ? ({ what: 'commented', who: signedBy(now, takes), text: reason(takes.why) } as const)
    : undefined;
  if (taskNow(saved)?.status === to) return;
  all.happened(saved.place, { what: 'moved', to, ...signedIfKnown(now, takes) });
  if (comment) all.happened(saved.place, comment);
}
