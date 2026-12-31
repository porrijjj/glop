/** What a new fork begins with: the stages before its own, all used, and what is planned from there on. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import { idsOf } from '#backend/rules/lists.ts';
import { neededIn } from '#backend/rules/staged-type.ts';
import type { Begins } from './new-text.ts';
import { plannedFrom } from './plan-of-fork.ts';
import { planned, type StagedHere, titleOf } from './staged-here.ts';
import { stageCalled } from './step-called.ts';
import { usesOf } from './used-called.ts';
import { valuesFor } from './values-of-fork.ts';

export interface Beginning extends Begins {
  /** Those it has to go through itself, which not every record of its type has. */
  readonly also: readonly string[];
}

export function beginningOf(now: Before, origin: StagedHere, called: string): Beginning {
  const stage = stageCalled(now, origin, called);
  const { saved, type } = origin;
  const all = idsOf(type.stages).filter((one) => planned(origin).has(one) || one === stage);
  const [before, own] = [all.slice(0, all.indexOf(stage)), all.slice(all.indexOf(stage))];
  if (before.length === 0)
    throw new Refused(
      `${titleOf(origin, { stage })} is the first stage of ${saved.text.name}, so a fork would use nothing. Add new work, or specify a later stage`,
      'stage',
    );
  const { steps, parts } = plannedFrom(origin, before, own);
  const needed = new Set([stage, ...idsOf(neededIn(type))]);
  return {
    steps: [...before.map((one) => ({ stage: one, uses: usesOf(now, [{ there: origin, step: one }]) })), ...steps],
    parts,
    values: valuesFor(now.setup.properties, saved, type.record),
    also: own.filter((one) => !needed.has(one)),
  };
}
