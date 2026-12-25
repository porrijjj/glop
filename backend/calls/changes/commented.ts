/** Finds the file of an asset that somebody comments on. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { AssetEvent } from '#backend/files/events.ts';
import { handedIn, withoutLinks } from '#backend/rules/files.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { StepFile } from '#backend/calls/shown/listed.ts';
import { Mentioned } from '#backend/calls/shown/names.ts';
import { savedAsset } from '#backend/calls/shown/saved.ts';
import { pathCalled } from './choose.ts';

type Wanted = NonNullable<TakesOf<'comment'>['on']>;
type About = NonNullable<Extract<AssetEvent, { what: 'commented' }>['file']>;

/** The fingerprint a file had when somebody handed it in. */
function recorded(now: Now, { record, step, path }: StepFile): string | undefined {
  const files = savedAsset(now, record)?.steps.get(step);
  return files && withoutLinks(handedIn(files.step)).find((one) => one.path === path)?.sha256;
}

export function commentedFile(now: Now, record: StoredRecord, { path, step, mark, spot }: Wanted): About {
  // Nobody can say which state of something behind a link a comment is about
  const all = [...StepFile.all(now, record, step, new Mentioned(now))].filter(({ file }) => file.link === undefined);
  const called = pathCalled(
    all.map(({ file }) => file.path),
    path,
  );
  const own = all.find(({ file }) => file.path === called);
  if (!own) throw new Refused(`${record.name} has no file ${path}${step === undefined ? '' : ` in ${step}`}`);
  const sha256 = mark ?? own.file.mark ?? recorded(now, own);
  if (sha256 === undefined) throw new Refused(`${path} is not there any more`);
  return { step: own.step, path: own.path, sha256, ...(spot && { spot }) };
}
