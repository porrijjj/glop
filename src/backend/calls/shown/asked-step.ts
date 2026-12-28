/** One step of a record that somebody asks for, whether it is finished or not. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { choose } from '#backend/calls/changes/choose.ts';
import { stageCalled } from '#backend/calls/changes/step-called.ts';
import { titleOf } from '#backend/calls/changes/staged-here.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { toUse } from '#backend/rules/lists.ts';
import type { StagedHere } from './saved.ts';

export interface Called {
  readonly stage?: string | undefined;
  readonly part?: string | undefined;
}

/** Its ID. None when nobody asks for one. `own` is there only for a record with stages whose steps are known. */
export function stepAsked(
  now: Now,
  own: StagedHere | undefined,
  { name: record, refused }: Pick<StoredRecord, 'name' | 'refused'>,
  { stage, part: called }: Called,
): string | undefined {
  if (stage === undefined && called === undefined) return undefined;
  if (!own)
    throw new Refused(`Cannot list stages for ${record}${refused.length > 0 ? ' until its problems are fixed' : ''}`);
  const { saved, work, steps } = own;
  const { name } = saved.text;
  const part = called === undefined ? undefined : choose(work.parts ?? [], called, `a part of ${name}`).id;
  const id = stage === undefined ? undefined : stageCalled(now, own, stage);
  const key = id === undefined ? '' : keyOf(part === undefined ? { stage: id } : { stage: id, part });
  if (steps.has(key)) return key;
  const those = [...steps.values()].filter(({ step }) => step.part === part).map(({ step }) => titleOf(own, step));
  const why = id === undefined ? 'Specify a stage as well' : `${name} has no step planned there`;
  throw new Refused(`${why}${toUse(those, '; ')}`);
}
