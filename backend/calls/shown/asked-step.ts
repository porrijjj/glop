/** One step of an asset that somebody asks for, whether it is finished or not. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { choose } from '#backend/calls/changes/choose.ts';
import { stageCalled } from '#backend/calls/changes/step-called.ts';
import { titleOf } from '#backend/calls/changes/asset-here.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { AssetHere } from './saved.ts';
import type { Asset } from './stages.ts';

interface Called {
  readonly stage?: string | undefined;
  readonly part?: string | undefined;
}

/** Its ID. None when nobody asks for one. `own` is there only for an asset whose steps are known. */
export function stepAsked(
  now: Now,
  own: AssetHere | undefined,
  { name: record, refused }: Pick<StoredRecord, 'name' | 'refused'>,
  { stage, part: called }: Called,
): string | undefined {
  if (stage === undefined && called === undefined) return undefined;
  if (!own)
    throw new Refused(
      `Nobody can say which stages ${record} has${refused.length > 0 ? ' before it is corrected' : ''}`,
    );
  const { saved, asset, steps } = own;
  const { name } = saved.text;
  const part = called === undefined ? undefined : choose(asset.parts ?? [], called, `a part of ${name}`).id;
  const id = stage === undefined ? undefined : stageCalled(now, own, stage);
  const key = id === undefined ? '' : keyOf(part === undefined ? { stage: id } : { stage: id, part });
  if (steps.has(key)) return key;
  const those = [...steps.values()].filter(({ step }) => step.part === part).map(({ step }) => titleOf(own, step));
  const why = id === undefined ? 'Say the stage too' : `${name} has nothing planned there`;
  throw new Refused(`${why}. Use ${those.join('; ')}`);
}

/** Leaves out every other step, but for those it waits for and those whose approvals matter to it. */
export function onlyStep(asset: Asset, id: string): Asset {
  const { before = [], waiting = [] } = asset.steps.find((step) => step.id === id) ?? {};
  const kept = new Set([id, ...before, ...waiting]);
  return { ...asset, steps: asset.steps.filter((step) => kept.has(step.id)) };
}
