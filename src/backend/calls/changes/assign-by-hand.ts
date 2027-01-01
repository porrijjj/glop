/** Names whoever has the next move on work that somebody moves by hand. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { byHandNow } from '#backend/files/now.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { isOverFor } from './cancel.ts';
import { signedBy } from './signed.ts';
import { valuesWith } from './values-text.ts';

type Takes = Pick<TakesOf<'assign'>, 'user' | 'by' | 'info'>;

/** Together with a new status, which can be the one that opens it again. */
export function nameOn(now: Before, saved: SavedByHand, { user, ...signed }: Takes, all: Change): void {
  const { sets } = valuesWith(now, saved, [['assignee', user]], saved);
  for (const set of sets) all.happened(saved.place, { ...set, who: signedBy(now, signed) });
}

export function assignByHand(now: Before, saved: SavedByHand, takes: Takes, all: Change): void {
  const status = now.setup.statuses.find(({ id }) => id === byHandNow(saved)?.status);
  if (status && isOver(status.category) && takes.user !== null) throw isOverFor(saved.text.name, status.name);
  nameOn(now, saved, takes, all);
}
