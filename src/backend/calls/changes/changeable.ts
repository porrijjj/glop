/** Finds the record that somebody changes. */
import { recordNamed, whyUnread } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { goesThroughStages, type SavedAsset, type SavedRecord } from '#backend/files/read.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { hasStages, isWork, workTypes } from '#backend/rules/work.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';
import { extensionFor } from './checked.ts';

export interface Named {
  readonly record: StoredRecord;
  readonly saved: SavedRecord;
}

/** None of it can be changed while nobody can read it, and nothing of an asset while something is wrong with its extension. */
function savedIn(now: Now, record: StoredRecord): Named {
  const saved = savedRecord(now, record);
  if (saved && goesThroughStages(saved)) extensionFor(now, saved);
  if (saved) return { record, saved };
  throw new Refused(whyUnread(record));
}

/** The type of a record in words, such as an epic. */
function typeOf({ type }: StoredRecord): string {
  const { article, name } = definitions.types.find(({ id }) => id === type) ?? { article: 'a', name: 'record' };
  return `${article} ${name.toLowerCase()}`;
}

/** An epic, a task or an asset. Nothing else has files of its own that these calls change. `isFor` says which types this one is for. */
export function changeable(now: Now, name: string, isFor = isWork): Named {
  const record = now.items.record(recordNamed(now.db, name));
  if (record.type !== undefined && !isFor(record.type))
    throw new Refused(`${record.name} is ${typeOf(record)}; this command only applies to epics, tasks, and assets`);
  return savedIn(now, record);
}

export function assetCalled(now: Now, name: string): SavedAsset {
  const { saved } = savedIn(now, now.items.record(recordNamed(now.db, name, workTypes.filter(hasStages))));
  if (!goesThroughStages(saved)) throw new Error(`${saved.id} goes through no stages`);
  return saved;
}
