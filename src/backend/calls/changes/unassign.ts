/** Takes all that is left to do from a user. What is over keeps who did it. */
import { whyUnread } from '#backend/cache/named.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';
import type { Change } from '#backend/files/change.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import { fitsIn } from '#backend/rules/filters.ts';
import { signedIfKnown } from './signed.ts';
import { stepsLeft } from './steps-left.ts';

const isOpen = fitsIn({ 'status-category': 'open' });

type Signed = Pick<TakesOf<'archiveUser'>, 'by' | 'info'>;

/** Gives the IDs of the work that they were assigned to. */
export function unassign(now: Before, user: string, takes: Signed, all: Change): string[] {
  const { items } = now;
  const open = items.assignedTo(user).filter((item) => isOpen((property) => items.facts(item).get(property) ?? []));
  const nobody = { what: 'assigned', ...signedIfKnown(now, takes), to: null } as const;
  return open.map((item) => {
    const record = items.record(item);
    const saved = savedRecord(now, record);
    if (!saved) throw new Refused(whyUnread(record));
    if (goesThroughStages(saved))
      for (const step of stepsLeft(now, saved, user)) all.happened(saved.place, { ...nobody, step });
    else all.happened(saved.place, nobody);
    return saved.id;
  });
}
