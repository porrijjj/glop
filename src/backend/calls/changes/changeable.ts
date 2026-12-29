/** Finds the record that somebody changes. */
import { recordNamed, whyUnread } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { goesThroughStages, type SavedStaged, type SavedRecord } from '#backend/files/read.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import { isWork, stagedTypes } from '#backend/rules/work.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';
import { BROUGHT } from '#backend/rules/definitions.ts';
import { extensionFor } from './checked.ts';

export interface Named {
  readonly record: StoredRecord;
  readonly saved: SavedRecord;
}

/** None of it can be changed while nobody can read it, and nothing of a record with stages while something is wrong with its extension. */
function savedIn(now: Now, record: StoredRecord): Named {
  const saved = savedRecord(now, record);
  if (saved && goesThroughStages(saved)) extensionFor(now, saved);
  if (saved) return { record, saved };
  throw new Refused(whyUnread(record));
}

/** Any work. Nothing else has files of its own that these calls change. `isFor` says which types this one is for. */
export function changeable(now: Now, name: string, isFor = isWork): Named {
  const record = now.items.record(recordNamed(now.db, name));
  if (record.type !== undefined && !isFor(record.type))
    throw new Refused(
      `${record.name} is ${aRecord(record.type)}; this command only applies to epics, tasks, assets, and other work`,
    );
  return savedIn(now, record);
}

const whyNoStages = (name: string) => `${name} has no stages, so this command does not apply to it`;

function withStages(now: Now, item: number): SavedStaged {
  const { saved } = savedIn(now, now.items.record(item));
  if (!goesThroughStages(saved)) throw new Refused(whyNoStages(saved.text.name));
  return saved;
}
export const stagedCalled = (now: Now, name: string): SavedStaged =>
  withStages(now, recordNamed(now.db, name, [...stagedTypes, BROUGHT], whyNoStages));
/** Only one that has a folder of the project and can be in several epics. */
export const assetCalled = (now: Now, name: string): SavedStaged =>
  withStages(now, recordNamed(now.db, name, stagedTypes));
