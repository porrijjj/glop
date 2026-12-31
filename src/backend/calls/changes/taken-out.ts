/** What becomes of the steps that somebody takes out of a record. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { usersOf } from '#backend/cache/uses.ts';
import { keyOf, planning } from '#backend/rules/plan.ts';
import type { GoingOn } from './part-text.ts';
import { stagedThere, titleOf } from './staged-here.ts';

/** Why a step has to stay while others use it, each with how it stops that. */
const whyUsed = (now: Now, id: string, key: string, title: string): string[] =>
  usersOf(now.db, id, key).flatMap((user) => {
    const { work } = stagedThere(now, user);
    return work.steps
      .filter(({ uses = [] }) => uses.some((one) => one.id === id && one.step === key))
      .map(
        (step) =>
          `${work.name} uses ${title}. Stop using it in ${work.name} first: ${planning(user, step)} --uses none`,
      );
  });

/** Those with files, which stay saved. Refuses when a step that stays waits for one of them, or other work uses one. */
export function takenOut(now: Now, { saved, here, current: { work } }: GoingOn, isOut: (key: string) => boolean) {
  const called = (step: Parameters<typeof keyOf>[0]) => titleOf({ here, work }, step);
  const out = work.steps.filter((step) => isOut(keyOf(step)));
  for (const step of work.steps.filter((one) => !out.includes(one))) {
    const needed = out.find((one) => (step.after ?? []).includes(keyOf(one)));
    if (needed) throw new Refused(`${called(step)} depends on ${called(needed)}. Update its dependencies first`);
  }
  const used = out.flatMap((step) => whyUsed(now, saved.id, keyOf(step), called(step)));
  if (used.length > 0) throw new Refused(used);
  return out
    .filter(({ files, supporting }) => files ?? supporting)
    .map((step) => ({ id: keyOf(step), name: called(step) }));
}
