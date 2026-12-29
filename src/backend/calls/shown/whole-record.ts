import { recordNamed } from '#backend/cache/named.ts';
import type { show as definition } from '#calls/show.ts';
import type { Answers } from '#backend/calls/does.ts';
import { workflowOfRecord } from './workflow.ts';
import { Mentioned } from './names.ts';
import { askedOf } from './one-step.ts';
import { ownFiles } from './own-files.ts';
import { rowWithNext } from './row-with-next.ts';
import { placeOf, savedStaged, textsOf } from './saved.ts';
import { sectionsOf } from './sections.ts';

/** All there is to know about a record. */
export const wholeRecord: Answers<typeof definition> = (now, { name, stage, part, fresh = false }) => {
  const item = recordNamed(now.db, name);
  const found = now.items.record(item);
  const { refused, row } = found;
  const mentioned = new Mentioned(now);
  const files = ownFiles(now, found);
  const own = savedStaged(now, found);
  const place = placeOf(now, found);
  const workflow = own && workflowOfRecord(now, own, found, mentioned, fresh);
  return {
    version: now.version,
    ...rowWithNext(now, item, found, mentioned),
    ...textsOf(now, found),
    ...(place !== undefined && { path: place }),
    sections: sectionsOf(now, found),
    problems: [...refused, ...(row.problems ?? []).map(now.say)],
    ...(files.length > 0 && { files }),
    ...askedOf(now, { record: found, own, workflow, mentioned }, { stage, part, fresh }),
    names: mentioned.all(),
  };
};
