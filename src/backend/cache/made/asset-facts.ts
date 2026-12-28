/** What is worked out of an asset, by the IDs the project has for its properties and choices. */
import { type Facts, filled } from '#backend/cache/item.ts';
import { type ExtensionHere, type Setup, userWith } from '#backend/cache/setup.ts';
import { heldSays, isOfOthers, valuesOf } from '#backend/rules/calculation.ts';
import type { Category } from '#backend/rules/category.ts';
import { ownProperty } from '#backend/rules/definitions.ts';
import { tagsByGroup } from '#backend/rules/tags.ts';
import type { Standing } from './standing.ts';

/** What it says itself. Without its extension nobody knows what its tags are called there. */
const plain = (
  { asset }: Standing,
  { extension }: ExtensionHere,
  { collections: { ids } }: Setup,
  tags: Facts,
): Facts => ({
  ...tags,
  'asset-type': asset.type,
  tags: [...[tags['tags'] ?? []].flat(), ...(asset.tags ?? []).map((tag) => ids.plain(extension.id, 'tags', tag))],
});

/** What its type, tags and stages say. Only its type while it breaks a rule, since the others could be wrong too. */
export function factsOf(standing: Standing, here: ExtensionHere, setup: Setup): Facts {
  const { asset, now } = standing;
  const { extension, tags, unknown } = here;
  const { ids } = setup.collections;
  if (!now && unknown === undefined) return { 'asset-type': asset.type };
  const groups = Object.entries(tagsByGroup(extension, asset, tags)).map(
    ([group, own]) =>
      [ids.property(extension.id, group), own.map((tag) => ids.choice(extension.id, group, tag))] as const,
  );
  if (!now) return plain(standing, here, setup, Object.fromEntries(groups));
  return {
    ...Object.fromEntries(groups),
    'asset-type': asset.type,
    stage: ids.choice(extension.id, 'stage', now.whole.stage),
  };
}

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
