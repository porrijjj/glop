/** What is worked out of a record, by the IDs the project has for its properties and choices. */
import { type Facts, filled } from '#backend/cache/item.ts';
import { type ExtensionHere, type Setup, userWith } from '#backend/cache/setup.ts';
import { heldSays, isOfOthers, valuesOf } from '#backend/rules/calculation.ts';
import type { Category } from '#backend/rules/category.ts';
import { ownProperty } from '#backend/rules/definitions.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { type Used, usedIn } from '#backend/rules/uses.ts';
import type { Standing } from './standing.ts';
import { turnAt } from './turn.ts';

interface StepOf {
  readonly workflowProgress: string;
  readonly by?: string;
}

/** What its stages say. Nothing while it breaks a rule, since that could be wrong too. */
export const factsOf = ({ now }: Standing, { extension }: ExtensionHere, setup: Setup): Facts => ({
  ...(now && { stage: setup.collections.ids.choice(extension.id, 'stage', now.whole.stage) }),
});

/** The steps of others that it uses, each once. */
export const usesOf = ({ recorded }: Standing): Used[] => [...usedIn(recorded).values()];

export const stagesOf = ({ now }: Standing, extension: string, { collections: { ids } }: Setup) =>
  now?.whole.stages.map(({ id, workflowProgress, planned, finished }) =>
    filled({ id: ids.choice(extension, 'stage', id), workflowProgress, planned, finished }),
  );

/** Of the stages that count. While nobody can say where it stands, only what somebody set to done counts as over. */
const progressOf = ({ now, recorded }: Standing): [key: string, Parameters<typeof turnAt>[3]][] =>
  now
    ? Array.from(now.steps).filter(([, { step }]) => now.whole.counted.includes(step.stage))
    : recorded.steps.map((step) => [
        keyOf(step),
        { step, workflowProgress: step.status?.to ?? 'to do', isLocked: true },
      ]);

/** How far each step is by its key, with the user who has the next move. */
export const stepsOf = (standing: Standing, setup: Setup): ReadonlyMap<string, StepOf> =>
  new Map(
    progressOf(standing).map(([key, found]) => {
      const user = userWith(setup, turnAt(setup, standing.history, key, found));
      return [key, { workflowProgress: found.workflowProgress, ...(user && { by: user.id }) }];
    }),
  );

const { asset: workers } = ownProperty('assignee').types;

/** Those who have the next move in the steps of a record with this status category. */
export const workersIn = (steps: ReturnType<typeof stepsOf>, category: Category): string[] =>
  isOfOthers(workers)
    ? valuesOf(
        workers,
        Array.from(steps.values(), (step) => heldSays('steps', step, category)),
      ).map(String)
    : [];
