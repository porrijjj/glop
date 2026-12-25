import { familyOf } from '#backend/cache/family.ts';
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { commentsAbout, listing, type StoredRecord } from '#backend/cache/stored.ts';
import type { file as definition } from '#calls/file.ts';
import type { Answers } from './does.ts';
import { commentOf } from './shown/event.ts';
import { listedFile, StepFile } from './shown/listed.ts';
import { Mentioned } from './shown/names.ts';

/** The only record somebody asks about, or each that lists the file. */
const recordsFor = ({ db, items }: Now, all: readonly string[], name: string | undefined): StoredRecord[] =>
  name === undefined ? all.flatMap((id) => items.named(id) ?? []) : [items.record(recordNamed(db, name))];

/** The same file in the other forks, as far as they have it. */
const alikeIn = (now: Now, own: StepFile, mentioned: Mentioned) =>
  familyOf(now.db, own.record.id).flatMap((id) => {
    const found = now.items.named(id);
    const file = found && own.alikeIn(now, found, mentioned);
    return file ? { record: mentioned.add(id), file } : [];
  });

export const file: Answers<typeof definition> = (now, { path, name, step }) => {
  const mentioned = new Mentioned(now);
  const listed = listing(now.db, path);
  const records = recordsFor(now, listed, name);
  const [own] = records.flatMap((record) => StepFile.find(now, record, { path, step }, mentioned) ?? []);
  if (!own && step !== undefined) throw new Refused(`Step ${step} does not list ${path}`);
  const others = records.filter(({ id }) => listed.includes(id));
  const [shown] = own ? [own.file] : others.map((record) => listedFile(now, record, path));
  if (!shown)
    throw new Refused(name === undefined ? `No record lists ${path}` : `${records[0]?.name} does not list ${path}`);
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
