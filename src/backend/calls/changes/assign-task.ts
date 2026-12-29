/** Names whoever has the next move on an epic or a task. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { taskNow } from '#backend/files/now.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { isOverFor } from './cancel.ts';
import { signedIfKnown } from './signed.ts';
import { valuesWith } from './values-text.ts';

type Takes = Pick<TakesOf<'assign'>, 'user' | 'by' | 'info'>;

/** Together with a new status, which can be the one that opens it again. */
export function nameOn(now: Before, saved: SavedTask, { user, ...signed }: Takes, all: Change): void {
  const { sets } = valuesWith(now, saved, [['assignee', user]], saved);
  for (const set of sets) all.happened(saved.place, { ...set, ...signedIfKnown(now, signed) });
}

export function assignTask(now: Before, saved: SavedTask, takes: Takes, all: Change): void {
  const status = now.setup.statuses.find(({ id }) => id === taskNow(saved)?.status);
  if (status && isOver(status.category) && takes.user !== null) throw isOverFor(saved.text.name, status.name);
  nameOn(now, saved, takes, all);
}
