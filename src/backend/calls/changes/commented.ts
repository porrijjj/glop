/** Finds the file of a record that somebody comments on. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { StagedEvent } from '#backend/files/events.ts';
import { attachedTo, withoutLinks } from '#backend/rules/files.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { StepFile } from '#backend/calls/shown/listed.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { savedStaged } from '#backend/calls/shown/saved.ts';
import { otherPaths, pathCalled } from './choose.ts';

type Wanted = NonNullable<TakesOf<'comment'>['on']>;
type About = NonNullable<Extract<StagedEvent, { what: 'commented' }>['file']>;

/** The fingerprint a file had the last time that somebody looked at it. */
function recorded(now: Now, { record, step, path }: StepFile): string | undefined {
  const files = savedStaged(now, record)?.steps.get(step);
  return files && withoutLinks(attachedTo(files.step)).find((one) => one.path === path)?.sha256;
}

export function commentedFile(now: Now, record: StoredRecord, { path, step, mark, spot }: Wanted): About {
  // Nobody can say which state of something behind a link a comment is about
  const all = [...StepFile.all(now, record, step, new Mentioned(now))].filter(({ file }) => file.link === undefined);
  const paths = all.map(({ file }) => file.path);
  const called = pathCalled(paths, path);
  const own = all.find(({ file }) => file.path === called);
  if (!own) {
    const why = `${record.name} has no file ${path} in ${step ?? 'a stage'}, and only files of a stage can have comments on them`;
    throw new Refused(`${why}${otherPaths(paths) || '. Name the file in your comment instead'}`);
  }
  const sha256 = mark ?? own.file.mark ?? recorded(now, own);
  if (sha256 === undefined) throw new Refused(`${path} no longer exists`);
  return { step: own.step, path: own.path, sha256, ...(spot && { spot }) };
}
