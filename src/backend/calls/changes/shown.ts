import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { rowOf } from '#backend/calls/shown/row.ts';
import type { Given } from '#calls/call.ts';
import type { newId, set } from '#calls/records.ts';

type Shown = Given<(typeof set)['gives']>;

/** A record as it is once a change is saved. */
export const shownRecord =
  (id: string) =>
  (after: Now): Shown => {
    const mentioned = new Mentioned(after);
    const row = rowOf(after, recordNamed(after.db, id), mentioned);
    return { version: after.version, row, names: mentioned.all() };
  };

/** Several records as they are then, in this order. */
export function shownRows(after: Now, ids: readonly string[]): Pick<Shown, 'names'> & { rows: Shown['row'][] } {
  const mentioned = new Mentioned(after);
  const rows = ids.map((id) => rowOf(after, recordNamed(after.db, id), mentioned));
  return { rows, names: mentioned.all() };
}

/** The same for one that begins with what another has, with what was wrong there. */
export const withLeftOut =
  (id: string, leftOut: Given<(typeof newId)['gives']>['leftOut']) =>
  (after: Now): Given<(typeof newId)['gives']> => ({ ...shownRecord(id)(after), leftOut });
