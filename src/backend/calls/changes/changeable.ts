/** Finds the record that somebody changes. */
import { recordNamed, recordRather, whyUnread } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { goesThroughStages, hasFolder, type SavedStaged, type SavedRecord } from '#backend/files/read.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import { everyWork, isWork, stagedTypes } from '#backend/rules/work.ts';
import { savedRecord } from '#backend/calls/shown/saved.ts';
import { BROUGHT, hasType } from '#backend/rules/definitions.ts';
import { extensionFor } from './checked.ts';

export interface Named {
  readonly record: StoredRecord;
  readonly saved: SavedRecord;
}

/** None of it can be changed while nobody can read it, and nothing of a record with stages while its extension can't say what it has to be. */
function savedIn(now: Now, record: StoredRecord): Named {
  const saved = savedRecord(now, record);
  if (saved && goesThroughStages(saved)) extensionFor(now, saved);
  if (saved) return { record, saved };
  throw new Refused(whyUnread(record));
}

/** What any of these changes can be about. A guide or a tool never hides the work that somebody means. */
const CHANGED = [...everyWork, 'user'];
const whyNotFor = (name: string, type: string | null): string =>
  `${name} is ${type === null ? 'something else' : aRecord(type)}; this command only applies to epics, tasks, assets, and other work`;

/** The work or the user that somebody changes. */
export const recordCalled = (now: Now, name: string): StoredRecord =>
  now.items.record(recordNamed(now.db, name, CHANGED, whyNotFor));

/** Any record, also one that has no file of its own here, such as a guide. */
export const anyCalled = (now: Now, name: string): StoredRecord =>
  now.items.record(recordRather(now.db, name, CHANGED));

/** Whether a record says itself what it relates to. */
export const isChanged = ({ type }: StoredRecord): boolean => type === undefined || hasType(CHANGED, type);

/** Any work. Nothing else has files of its own that these calls change. `isFor` says which types this one is for. */
export function changeable(now: Now, name: string, isFor = isWork): Named {
  const record = recordCalled(now, name);
  if (record.type !== undefined && !isFor(record.type)) throw new Refused(whyNotFor(record.name, record.type));
  return savedIn(now, record);
}

const whyNoStages = (name: string) => `${name} has no stages, so this command does not apply to it`;

function withStages(now: Now, item: number): SavedStaged {
  const { saved } = savedIn(now, now.items.record(item));
  if (!goesThroughStages(saved)) throw new Refused(whyNoStages(saved.text.name));
  return saved;
}
/** Everything that can go through stages. */
export const STAGED = [...stagedTypes, BROUGHT];
export const stagedCalled = (now: Now, name: string): SavedStaged =>
  withStages(now, recordNamed(now.db, name, STAGED, whyNoStages));
/** Only one that has a folder of the project. */
export function inFolderCalled(now: Now, name: string): SavedStaged {
  const saved = stagedCalled(now, name);
  if (hasFolder(saved.text)) return saved;
  throw new Refused(`${saved.text.name} has no folder in this project`);
}
