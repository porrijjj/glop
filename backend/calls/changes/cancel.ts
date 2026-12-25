/** Cancels an asset, or goes on with it. Everywhere else its status follows from its files and reviews. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedBy, signedIfKnown } from './signed.ts';

const isCanceled = ({ events }: SavedAsset) =>
  events.findLast(({ what }) => what === 'canceled' || what === 'restored')?.what === 'canceled';

/** Nothing is canceled without a reason. */
export function reason(why: string | undefined): string {
  if (why === undefined) throw new Refused('Say why it is canceled');
  return why;
}

export function cancel(now: Now, saved: SavedAsset, takes: TakesOf<'move'>, all: Change): void {
  const canceled = { what: 'canceled', who: signedBy(now, takes), why: reason(takes.why) } as const;
  if (!isCanceled(saved)) all.happened('assets', saved.place, canceled);
}

export const resume: Changes<typeof calls.resume> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  const { name } = saved.text;
  if (!('parts' in saved)) throw new Refused(`${name} is not an asset, so move it to another status instead`);
  if (!isCanceled(saved)) throw new Refused(`${name} is not canceled`);
  all.happened('assets', saved.place, { what: 'restored', ...signedIfKnown(now, takes) });
  return shownRecord(saved.id);
};
