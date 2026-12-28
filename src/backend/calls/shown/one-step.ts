/** All there is to know about one step of an asset. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { type Called, stepAsked } from './asked-step.ts';
import type { Mentioned } from './names.ts';
import { handInsOf } from './hand-ins.ts';
import type { StagedHere } from './saved.ts';
import type { Asset } from './stages.ts';

interface Shown {
  readonly record: StoredRecord;
  /** Both are there only for an asset whose steps are known. */
  readonly own: StagedHere | undefined;
  readonly asset: Asset | undefined;
  readonly mentioned: Mentioned;
}

/** Leaves out every other step, but for those it waits for, those that changed since and those whose approvals matter to it. */
function onlyStep(asset: Asset, id: string): Asset {
  const { before = [], waiting = [], newer = [] } = asset.steps.find((step) => step.id === id) ?? {};
  const kept = new Set([id, ...before, ...waiting, ...newer]);
  return { ...asset, steps: asset.steps.filter((step) => kept.has(step.id)) };
}

/** The asset, or what somebody asks for of it. */
export function askedOf(
  now: Now,
  { record, own, asset, mentioned }: Shown,
  { fresh = false, ...called }: Called & { readonly fresh?: boolean | undefined },
) {
  const step = stepAsked(now, own, record, called);
  if (!own || !asset) return {};
  if (step === undefined) return { asset };
  return { asset: onlyStep(asset, step), step, handIns: handInsOf(now, own, step, mentioned, fresh) };
}
