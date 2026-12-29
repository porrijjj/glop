/** Where the steps of a record stand. */
import { askedProblems } from './asked.ts';
import { stagedProblems } from './check.ts';
import { fingerprintOf } from './fingerprint.ts';
import type { GivenFor } from './given.ts';
import { refuse } from './invalid.ts';
import { contentProblems, type Plan, planOf, withMissing } from './plan.ts';
import type { StagedType, StagedWork } from './shapes.ts';
import { hasAny, hasReview, standing, type StepWorkflow } from './step.ts';
import type { User } from './team.ts';

/** A record with a plan that can be followed. */
interface Planned {
  readonly type: StagedType;
  readonly work: StagedWork;
  readonly plan: Plan;
  readonly team: readonly User[];
}

/**
 * Refuses a record that breaks a rule, or says where each of its steps stands, also those it still has to go through.
 * `earlier` are the files it ever had.
 */
export function workflowOf(
  type: StagedType,
  work: StagedWork,
  team: readonly User[],
  earlier: ReadonlySet<string> = new Set(),
): ReadonlyMap<string, StepWorkflow> {
  refuse(askedProblems(type, work));
  const plan = planOf(type, work, contentProblems(type, work));
  const found = standingIn({ type, work, plan, team });
  refuse(stagedProblems(type, work, found, earlier));
  return found;
}

/**
 * The same for a record as it was at some earlier moment, which nobody can correct any more. So only a plan that can't be
 * followed is refused, and a mistake in one step says nothing about where the others stood.
 */
export function workflowThen(
  type: StagedType,
  work: StagedWork,
  team: readonly User[],
): ReadonlyMap<string, StepWorkflow> {
  refuse(askedProblems(type, work));
  return standingIn({ type, work, plan: planOf(type, work), team });
}

/** What the record says for each property that a rule could ask about, or that it says nothing. */
const valuesFor = ({ askable }: StagedType, { properties = {} }: StagedWork): NonNullable<GivenFor['values']> =>
  Object.fromEntries(askable.map((id) => [id, properties[id] ?? null]));

/**
 * What each step has now, with all that it is built on. Right before one without files, or one that nobody reviews, is what
 * comes before that one too: nobody there would see that it changed.
 */
function givensIn({ type, work }: Planned, own: Plan, whole: Plan, hasBegun: (key: string) => boolean) {
  const prints = new Map(
    Array.from(whole.steps).flatMap(([key, step]) => (hasAny(step) ? [[key, fingerprintOf(step)] as const] : [])),
  );
  const values = valuesFor(type, work);
  const isJudged = (key: string) => prints.has(key) && hasReview(type, whole.steps.get(key)?.stage ?? '');
  const rightBefore = (plan: Plan, key: string): string[] =>
    (plan.waits.get(key) ?? []).flatMap((other) =>
      isJudged(other) ? other : rightBefore(plan, other).concat(prints.has(other) ? other : []),
    );
  return (key: string) => {
    const plan = hasBegun(key) ? own : whole;
    const built = (plan.below.get(key) ?? []).flatMap((other) => {
      const print = prints.get(other);
      return print === undefined ? [] : [[other, print] as const];
    });
    const given: GivenFor = {
      files: prints.get(key) ?? fingerprintOf({}),
      earlier: Object.fromEntries(built),
      values,
    };
    return { given, direct: rightBefore(plan, key) };
  };
}

function standingIn(planned: Planned): ReadonlyMap<string, StepWorkflow> {
  const { type, work, plan } = planned;
  // A stage that turns out to be missing never undoes work on a later one: only steps that nobody has begun wait for it
  const whole = planOf(type, withMissing(type, work));
  const hasBegun = (key: string) => {
    const step = plan.steps.get(key);
    return step !== undefined && (hasAny(step) || step.status !== undefined);
  };
  const givenIn = givensIn(planned, plan, whole, hasBegun);
  const found = new Map<string, StepWorkflow>();
  for (const key of whole.order) {
    const step = whole.steps.get(key);
    if (!step) continue;
    const waits = (hasBegun(key) ? plan : whole).waits.get(key) ?? [];
    const waiting = waits.filter((other) => found.get(other)?.workflowProgress !== 'done');
    found.set(key, standing(planned, { step, ...givenIn(key), waiting }));
  }
  return new Map(
    [...whole.steps.keys()].flatMap((key) => {
      const row = found.get(key);
      return row ? [[key, row] as const] : [];
    }),
  );
}

/** What is known about a step while its record breaks a rule: only the status that somebody set for it, and not what it waits for. */
export const standingAlone = (
  type: StagedType,
  work: StagedWork,
  team: readonly User[],
  step: StagedWork['steps'][number],
): StepWorkflow =>
  standing({ type, work, team }, { step, given: { files: fingerprintOf(step) }, direct: [], waiting: [] });

/** Why the status that somebody set for a step doesn't count. */
export const wrongStatuses = (steps: ReadonlyMap<string, StepWorkflow>): string[] =>
  Array.from(steps, ([key, { wrong }]) => wrong.map((why) => `${key}: ${why}`)).flat();
