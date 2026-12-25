import { familyOf } from '#backend/cache/family.ts';
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/project.ts';
import { Refused } from '#backend/cache/refused.ts';
import { commentsAbout, itemOf, listing, recordAt, type StoredRecord } from '#backend/cache/stored.ts';
import type { file as definition } from '#calls/file.ts';
import type { Answers } from './does.ts';
import { commentOf } from './shown/event.ts';
import { listedFile, StepFile } from './shown/listed.ts';
import { Mentioned } from './shown/names.ts';

/** The records that list it, or only the one that somebody named. */
function recordsWith({ db }: Now, path: string, name: string | undefined): StoredRecord[] {
  const all = listing(db, path).flatMap((id) => itemOf(db, id) ?? []);
  if (all.length === 0) throw new Refused(`No record lists ${path}`);
  if (name === undefined) return all.map((item) => recordAt(db, item));
  const wanted = recordAt(db, recordNamed(db, name));
  if (!all.some((item) => recordAt(db, item).id === wanted.id))
    throw new Refused(`${wanted.name} does not list ${path}`);
  return [wanted];
}

/** The same file in the other forks, as far as they have it. */
const alikeIn = (now: Now, own: StepFile, mentioned: Mentioned) =>
  familyOf(now.db, own.record.id).flatMap((id) => {
    const item = itemOf(now.db, id);
    const file = item === undefined ? undefined : own.alikeIn(now, recordAt(now.db, item), mentioned);
    return file ? { record: mentioned.add(id), file } : [];
  });

export const file: Answers<typeof definition> = (now, { path, name, step }) => {
  const mentioned = new Mentioned(now);
  const records = recordsWith(now, path, name);
  const [own] = records.flatMap((record) => StepFile.find(now, record, { path, step }, mentioned) ?? []);
  if (!own && step !== undefined) throw new Refused(`Step ${step} does not list ${path}`);
  const [shown] = own ? [own.file] : records.map((record) => listedFile(now, record, path));
  if (!shown) throw new Refused(`No record lists ${path}`);
  const comments = own ? commentsAbout(now.db, own.record.id, own.step, own.path) : [];
  return {
    version: now.version,
    file: shown,
    ...(own && { of: { record: mentioned.add(own.record.id), step: own.step } }),
    comments: comments.flatMap((comment) => commentOf(now, comment, mentioned) ?? []),
    alike: own ? alikeIn(now, own, mentioned) : [],
    names: mentioned.all(),
  };
};
