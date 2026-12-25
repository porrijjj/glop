/** What becomes of the steps that somebody takes out of an asset. */
import { Refused } from '#backend/cache/refused.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { titleOf } from './asset-here.ts';
import type { GoingOn } from './part-text.ts';

/** Those with something handed in, which stays saved. Refuses when a step that stays waits for one of them. */
export function takenOut({ here, current: { asset } }: GoingOn, isOut: (key: string) => boolean) {
  const called = (step: Parameters<typeof keyOf>[0]) => titleOf({ here, asset }, step);
  const out = asset.steps.filter((step) => isOut(keyOf(step)));
  for (const step of asset.steps.filter((one) => !out.includes(one))) {
    const needed = out.find((one) => (step.after ?? []).includes(keyOf(one)));
    if (needed) throw new Refused(`${called(step)} waits for ${called(needed)}, so change what it waits for first`);
  }
  return out.filter(({ files }) => files).map((step) => ({ id: keyOf(step), name: called(step) }));
}
