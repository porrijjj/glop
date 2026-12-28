/** What becomes of the steps that somebody takes out of a record. */
import { Refused } from '#backend/cache/refused.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { titleOf } from './staged-here.ts';
import type { GoingOn } from './part-text.ts';

/** Those with files, which stay saved. Refuses when a step that stays waits for one of them. */
export function takenOut({ here, current: { work } }: GoingOn, isOut: (key: string) => boolean) {
  const called = (step: Parameters<typeof keyOf>[0]) => titleOf({ here, work }, step);
  const out = work.steps.filter((step) => isOut(keyOf(step)));
  for (const step of work.steps.filter((one) => !out.includes(one))) {
    const needed = out.find((one) => (step.after ?? []).includes(keyOf(one)));
    if (needed) throw new Refused(`${called(step)} depends on ${called(needed)}. Update its dependencies first`);
  }
  return out
    .filter(({ files, supporting }) => files ?? supporting)
    .map((step) => ({ id: keyOf(step), name: called(step) }));
}
