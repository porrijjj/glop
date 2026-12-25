/** Finds the record that somebody changes. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';
import { areaOf } from './checked.ts';

export interface Named {
  readonly record: StoredRecord;
  readonly saved: SavedTask | SavedAsset;
}

/** None of it can be changed while nobody can read it, and nothing of an asset while something is wrong with its area. */
function savedIn(now: Now, record: StoredRecord): Named {
  const saved = savedRecord(now, record);
  if (saved && 'parts' in saved) areaOf(now, saved.text.area);
  if (saved) return { record, saved };
  throw new Refused(`Nobody can read ${record.name}, so correct this first: ${record.row.problems?.[0]}`);
}

/** The type of a record in words, such as an epic. */
function typeOf({ type }: StoredRecord): string {
  const { article, name } = definitions.types.find(({ id }) => id === type) ?? { article: 'a', name: 'record' };
  return `${article} ${name.toLowerCase()}`;
}

/** An epic, a task or an asset. Nothing else has files of its own that these calls change. */
export function changeable(now: Now, name: string): Named {
  const record = now.items.record(recordNamed(now.db, name));
  const isOne =
    record.type === undefined || definitions.types.some((one) => one.id === record.type && one.comments === true);
  if (!isOne)
    throw new Refused(`${record.name} is ${typeOf(record)}, and this is only for an epic, a task or an asset`);
  return savedIn(now, record);
}

export function assetCalled(now: Now, name: string): SavedAsset {
  const { saved } = savedIn(now, now.items.record(recordNamed(now.db, name, ['asset'])));
  if (!('parts' in saved)) throw new Error('an asset is never saved as a task');
  return saved;
}
