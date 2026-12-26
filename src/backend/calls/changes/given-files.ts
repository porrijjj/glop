import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { madeOf } from '#backend/files/hand-in.ts';
import { lacking } from '#backend/files/needed.ts';
import { withoutLinks } from '#backend/rules/files.ts';
import type { calls } from '#calls/list.ts';
import type { Changes } from '#backend/calls/does.ts';
import { withInfo } from './file-info.ts';
import type { StepHere } from './step-called.ts';

type Takes = Parameters<Changes<typeof calls.handIn>>[1];
type All = Parameters<Changes<typeof calls.handIn>>[2];

/** What somebody hands in for a step, with everything that its files need to be shown. Also gives the copies of licenses. */
export function givenFiles(now: Now, own: Pick<StepHere, 'saved' | 'step' | 'ever'>, takes: Takes, all: All) {
  const { saved, step } = own;
  const made = madeOf(saved, step, takes, all);
  const { files, attachments = [] } = made;
  const places = withoutLinks([...files, ...attachments]).map(({ path }) => placeIn(saved.folder ?? '', path));
  const [lacks] = lacking(now.types, all.root, places);
  if (lacks !== undefined) throw new Refused(lacks);
  return withInfo(own, made, takes.fileInfo ?? {}, all);
}
