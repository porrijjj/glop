/** Where the steps of a record stand. */
import { askedProblems } from './asked.ts';
import { stagedProblems } from './check.ts';
import { fingerprintOf } from './fingerprint.ts';
import type { GivenFor } from './given.ts';
import { refuse } from './invalid.ts';
import { reviewerProblems } from './makers.ts';
import { belowOf, contentProblems, type Plan, planOf, withMissing } from './plan.ts';
import type { StagedType, StagedWork } from './shapes.ts';
import { hasAny, standing, type StepWorkflow } from './step.ts';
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

/** What each step has now, with all that it is built on. One without files is nothing that something could be built on. */
function givensIn({ type, work }: Planned, own: Plan, whole: Plan, hasBegun: (key: string) => boolean) {
  const prints = new Map(
    Array.from(whole.steps).flatMap(([key, step]) => (hasAny(step) ? [[key, fingerprintOf(step)] as const] : [])),
  );
  const [below, belowAll] = [belowOf(own), belowOf(whole)];
  const values = valuesFor(type, work);
  return new Map(
    Array.from(whole.steps.keys(), (key): [string, GivenFor] => {
      const built = ((hasBegun(key) ? below : belowAll).get(key) ?? []).flatMap((other) => {
        const print = prints.get(other);
        return print === undefined ? [] : [[other, print] as const];
      });
      return [key, { files: prints.get(key) ?? fingerprintOf({}), earlier: Object.fromEntries(built), values }];
    }),
  );
}

function standingIn(planned: Planned): ReadonlyMap<string, StepWorkflow> {
  const { type, work, plan } = planned;
  // A stage that turns out to be missing never undoes work on a later one: only steps that nobody has begun wait for it
  const whole = planOf(type, withMissing(type, work));
  const hasBegun = (key: string) => {
    const step = plan.steps.get(key);
    return step !== undefined && (hasAny(step) || step.status !== undefined);
  };
  const givens = givensIn(planned, plan, whole, hasBegun);
  const found = new Map<string, StepWorkflow>();
  for (const key of whole.order) {
    const [step, given] = [whole.steps.get(key), givens.get(key)];
    if (!step || !given) continue;
    const waits = (hasBegun(key) ? plan : whole).waits.get(key) ?? [];
    const waiting = waits.filter((other) => found.get(other)?.workflowProgress !== 'done');
    found.set(key, standing(planned, { step, given, waiting }));
  }
  return new Map(
    [...whole.steps.keys()].flatMap((key) => {
      const row = found.get(key);
      return row ? [[key, row] as const] : [];
    }),
  );
}

/** Why a review of a step doesn't count, although somebody set it to done. */
export const reviewProblems = (steps: ReadonlyMap<string, StepWorkflow>, team: readonly User[]): string[] =>
  Array.from(steps, ([key, { step }]) =>
    step.status ? reviewerProblems(team, step.status).map((why) => `${key}: ${why}`) : [],
  ).flat();
