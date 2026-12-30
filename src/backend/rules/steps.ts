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

/**
 * What each step has now, with all that it is built on. Right before one without files, or one that nobody reviews, is what
 * comes before that one too: nobody there would see that it changed.
 */
type Prints = StepWorkflow['prints'];
function givensIn(type: StagedType, own: Plan, whole: Plan, prints: Prints, hasBegun: (key: string) => boolean) {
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
    };
    const [below = [], byExtension = []] = [plan.below.get(key), plan.byExtension.get(key)];
    return { given, direct: rightBefore(plan, key), below, byExtension };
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
  const prints = new Map(
    Array.from(whole.steps).flatMap(([key, step]) => (hasAny(step) ? [[key, fingerprintOf(step)] as const] : [])),
  );
  const givenIn = givensIn(type, plan, whole, prints, hasBegun);
  const found = new Map<string, StepWorkflow>();
  for (const key of whole.order) {
    const step = whole.steps.get(key);
    if (!step) continue;
    const { waits } = hasBegun(key) ? plan : whole;
    const isOpen = (other: string) => found.get(other)?.workflowProgress !== 'done';
    const openBefore = (one: string, counts: (other: string) => boolean): string[] =>
      (waits.get(one) ?? []).filter(isOpen).flatMap((other) => (counts(other) ? [other] : openBefore(other, counts)));
    found.set(
      key,
      standing({ ...planned, prints }, { step, ...givenIn(key) }, (counts) => openBefore(key, counts)),
    );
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
  standing(
    { type, work, team, prints: new Map() },
    { step, given: { files: fingerprintOf(step) }, direct: [], below: [], byExtension: [] },
    () => [],
  );

/** Why the status that somebody set for a step doesn't count. */
export const wrongStatuses = (steps: ReadonlyMap<string, StepWorkflow>): string[] =>
  Array.from(steps, ([key, { wrong }]) => wrong.map((why) => `${key}: ${why}`)).flat();
