/** What is worked out of an asset, by the IDs the project has for its properties and choices. */
import { type Facts, filled } from '#backend/cache/item.ts';
import { type ExtensionHere, type Setup, userWith } from '#backend/cache/setup.ts';
import { heldSays, isOfOthers, valuesOf } from '#backend/rules/calculation.ts';
import type { Category } from '#backend/rules/category.ts';
import { ownProperty } from '#backend/rules/definitions.ts';
import type { Standing } from './standing.ts';

/** What its type and stages say. Only its type while it breaks a rule, since the others could be wrong too. */
export const factsOf = ({ asset, now }: Standing, { extension }: ExtensionHere, setup: Setup): Facts => ({
  'asset-type': asset.type,
  ...(now && { stage: setup.collections.ids.choice(extension.id, 'stage', now.whole.stage) }),
});

export const stagesOf = ({ now }: Standing, extension: string, { collections: { ids } }: Setup) =>
  now?.whole.stages.map(({ id, workflow, planned, finished }) =>
    filled({ id: ids.choice(extension, 'stage', id), workflow, planned, finished }),
  );

/** How far each step is, with the user who works on it. */
export const stepsOf = ({ now, history }: Standing, setup: Setup) =>
  now &&
  Array.from(now.steps, ([key, { workflow }]) => {
    const by = userWith(setup, history.assignee(key)?.by)?.id;
    return { workflow, ...(by !== undefined && { by }) };
  });

const { asset: workers } = ownProperty('assignee').types;

/** Those who still have something to do in the steps of an asset with this status category. */
export const workersIn = (steps: ReturnType<typeof stepsOf>, category: Category): string[] =>
  isOfOthers(workers)
    ? valuesOf(
        workers,
        (steps ?? []).map((step) => heldSays('steps', step, category)),
      ).map(String)
    : [];
