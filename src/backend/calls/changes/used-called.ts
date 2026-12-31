/** The steps of other work that somebody names to use their files. */
import { isName } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { StagedWork } from '#backend/files/formats.ts';
import { toUse } from '#backend/rules/lists.ts';
import { keyUsed, standingIn } from '#backend/rules/uses.ts';
import { STAGED } from './changeable.ts';
import { choose } from './choose.ts';
import { planned, type StagedHere, stagedThere, titleOf, toCorrect } from './staged-here.ts';

export type Uses = NonNullable<StagedWork['steps'][number]['uses']>;

/** Those who made what is in a step: itself, or what it uses while it has no files of its own. So `uses` always names them. */
function madeIn(now: Now, there: StagedHere, step: string): Uses {
  const { saved, stands, type } = there;
  if (!stands) throw toCorrect(there);
  const found = stands.get(step);
  if (found?.onlyUses !== true) return [{ id: saved.id, name: saved.text.name, step }];
  return standingIn(type, found.step).flatMap((one) => madeIn(now, stagedThere(now, one.id), one.step));
}

/** Each once, also when several of them have the files of the same one. */
export const usesOf = (now: Now, steps: readonly { readonly there: StagedHere; readonly step: string }[]): Uses => [
  ...new Map(steps.flatMap(({ there, step }) => madeIn(now, there, step)).map((one) => [keyUsed(one), one])).values(),
];

/** `called` is the work, and after a slash its step, unless a name has that slash itself. Without that it is the same stage, which only one of the same extension has. */
function stepUsed(now: Now, { here }: StagedHere, stage: string, called: string) {
  const at = isName(now.db, called, STAGED) ? -1 : called.lastIndexOf('/');
  const there = stagedThere(now, at < 0 ? called : called.slice(0, at));
  const steps = Array.from(planned(there), ([id, one]) => ({ id, name: titleOf(there, one) }));
  const { name } = there.saved.text;
  if (at >= 0) return { there, step: choose(steps, called.slice(at + 1), `a step of ${name}`).id };
  if (here.extension.id === there.here.extension.id && steps.some(({ id }) => id === stage))
    return { there, step: stage };
  throw new Refused(
    `Specify which stage of ${name} to use, such as ${name}/STAGE${toUse(steps.map((one) => one.name))}`,
  );
}

export const usesCalled = (now: Now, own: StagedHere, stage: string, called: readonly string[]): Uses =>
  usesOf(
    now,
    called.map((one) => stepUsed(now, own, stage, one)),
  );
