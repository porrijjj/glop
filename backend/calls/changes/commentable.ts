/** Finds the record that somebody comments on. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';

export interface Commentable {
  readonly record: StoredRecord;
  readonly saved: SavedTask | SavedAsset;
}

export function commentable(now: Now, name: string): Commentable {
  const record = now.items.record(recordNamed(now.db, name));
  const type = definitions.types.find(({ id }) => id === record.type);
  if (type && type.comments !== true)
    throw new Refused(`${record.name} is ${type.article} ${type.name.toLowerCase()}, and nobody can comment on one`);
  const saved = savedRecord(now, record);
  if (!saved) throw new Refused(`Nobody can read ${record.name}, so correct this first: ${record.row.problems?.[0]}`);
  return { record, saved };
}
