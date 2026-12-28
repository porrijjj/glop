import { Refused } from '#backend/cache/refused.ts';
import { commentsAbout, listing } from '#backend/cache/stored.ts';
import type { file as definition } from '#calls/file.ts';
import type { Answers } from './does.ts';
import { recordsFor } from './shown/asked-records.ts';
import { filesBeside } from './shown/beside.ts';
import { commentOf } from './shown/comment.ts';
import { StepFile } from './shown/listed.ts';
import { Mentioned } from './shown/names.ts';
import { listedFile } from './shown/own-files.ts';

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
    beside: others.flatMap((record) => filesBeside(now, record, path)),
    alike: own ? own.alike(now, mentioned) : [],
    names: mentioned.all(),
  };
};
