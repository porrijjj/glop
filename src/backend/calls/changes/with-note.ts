/** What somebody says with a new status. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { signedBy, signedIfKnown } from './signed.ts';

type Moving = Pick<TakesOf<'move'>, 'note' | 'by' | 'info'>;

/** Who moves it and what they say. Words need somebody who says them. */
export const withNote = (now: Before, takes: Moving) =>
  takes.note === undefined ? signedIfKnown(now, takes) : { who: signedBy(now, takes), note: takes.note };

/** Nothing happens to what is there already, so new words about it would be lost. `before` is what was said then. */
export function refuseLostNote({ note }: Moving, before: string | undefined, name: string, status: string): void {
  if (note !== undefined && note !== before)
    throw new Refused(`${name} is already ${status}. Post it with glopper comment instead`);
}
