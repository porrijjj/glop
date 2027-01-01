/** What somebody had to say about a new status, for whoever waits for it. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { event } from '#calls/shapes/activity.ts';
import type { names, row } from '#calls/shapes/records.ts';
import { eventOf } from './shown/event.ts';
import { Mentioned } from './shown/names.ts';
import { rowOf } from './shown/row.ts';

export interface Noted {
  readonly record: string;
  /** Whether a reviewer should only read it after looking at the files. What it says isn't there then. */
  readonly isHidden: boolean;
  readonly note: Given<typeof event>;
  readonly row: Given<typeof row>;
  readonly names: Given<typeof names>;
}

/** `item` is the number that the event has in the cache. */
export function noted(now: Now, item: number, isHidden: boolean): Noted {
  const mentioned = new Mentioned(now);
  const { record } = eventAt(now.db, item);
  const { text, ...rest } = eventOf(now, item, mentioned, record);
  const work = now.items.numbers([record]).get(record);
  if (work === undefined) throw new Error('something happened to work that is gone');
  return {
    record,
    isHidden,
    note: isHidden || text === undefined ? rest : { ...rest, text },
    row: rowOf(now, work, mentioned),
    names: mentioned.all(),
  };
}
