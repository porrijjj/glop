/** Finds the file of an asset that somebody comments on. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { AssetEvent } from '#backend/files/events.ts';
import { handedIn, withoutLinks } from '#backend/rules/files.ts';
import type { Taken } from '#calls/call.ts';
import type { comment } from '#calls/comments.ts';
import { StepFile } from './listed.ts';
import { Mentioned } from './names.ts';
import { savedAsset } from './saved.ts';

type Wanted = NonNullable<Taken<typeof comment>['file']>;
type About = NonNullable<Extract<AssetEvent, { what: 'commented' }>['file']>;

/** The fingerprint a file had when somebody handed it in. */
function recorded(now: Now, { record, step, path }: StepFile): string | undefined {
  const files = savedAsset(now, record)?.steps.get(step);
  return files && withoutLinks(handedIn(files.step)).find((one) => one.path === path)?.sha256;
}

/** `path` can also be the end of a path, as long as only one file ends with it. */
export function commentedFile(now: Now, record: StoredRecord, { path, step, mark, spot }: Wanted): About {
  // Nobody can say which state of something behind a link a comment is about
  const all = [...StepFile.all(now, record, step, new Mentioned(now))].filter(({ file }) => file.link === undefined);
  const whole = all.filter(({ file }) => file.path === path);
  const found = whole.length > 0 ? whole : all.filter(({ file }) => file.path.endsWith(`/${path}`));
  const paths = [...new Set(found.map(({ file }) => file.path))];
  if (paths.length > 1) throw new Refused([`${path} matches ${paths.length} files:`, ...paths].join('\n'));
  const [own] = found;
  if (!own) throw new Refused(`${record.name} has no file ${path}${step === undefined ? '' : ` in ${step}`}`);
  const sha256 = mark ?? own.file.mark ?? recorded(now, own);
  if (sha256 === undefined) throw new Refused(`${path} is not there any more`);
  return { step: own.step, path: own.path, sha256, ...(spot && { spot }) };
}
