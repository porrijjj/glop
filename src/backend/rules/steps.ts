/** Where the steps of a record stand. */
import { askedProblems } from './asked.ts';
import { layerProblems } from './builds-on.ts';
import { stagedProblems } from './check.ts';
import { fingerprintOf } from './fingerprint.ts';
import { refuse } from './invalid.ts';
import { contentProblems, type Plan, planOf } from './plan.ts';
import type { StagedType, StagedWork } from './shapes.ts';
import { foundationOf } from './stands-on.ts';
import { standing, type StepWorkflow } from './step.ts';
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
  refuse([...askedProblems(type, work), ...layerProblems(type, work)]);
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

function standingIn(planned: Planned): ReadonlyMap<string, StepWorkflow> {
  const { type, work, plan } = planned;
  const { inOrder, keys, prints, of, openBefore } = foundationOf(type, work, plan);
  const found = new Map<string, StepWorkflow>();
  const isOpen = (key: string) => found.get(key)?.workflowProgress !== 'done';
  for (const [key, step] of inOrder)
    found.set(
      key,
      standing({ ...planned, prints }, { step, ...of(key) }, (counts) => openBefore(key, isOpen, counts)),
    );
  return new Map(
    keys.flatMap((key) => {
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
    { step, given: { files: fingerprintOf(step) }, on: { direct: [], below: [], byExtension: [] } },
    () => [],
  );

/** Why the status that somebody set for a step doesn't count. */
export const wrongStatuses = (steps: ReadonlyMap<string, StepWorkflow>): string[] =>
  Array.from(steps, ([key, { wrong }]) => wrong.map((why) => `${key}: ${why}`)).flat();
