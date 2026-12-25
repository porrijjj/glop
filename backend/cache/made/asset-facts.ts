/** What is worked out of an asset, by the IDs the project has for its properties and choices. */
import { type Facts, filled } from '#backend/cache/item.ts';
import type { AreaHere, Setup } from '#backend/cache/setup.ts';
import { tagsByGroup } from '#backend/rules/tags.ts';
import type { Standing } from './standing.ts';

/** What its type, tags and stages say. Nothing while it breaks a rule, since that could be wrong too. */
export function factsOf({ asset, now }: Standing, { area, tags }: AreaHere, { collections: { ids } }: Setup): Facts {
  if (!now) return { area: area.id };
  const groups = Object.entries(tagsByGroup(area, asset, tags)).map(
    ([group, own]) => [ids.property(area.id, group), own.map((tag) => ids.choice(area.id, group, tag))] as const,
  );
  return {
    area: area.id,
    'asset-type': ids.choice(area.id, 'asset-type', asset.type),
    ...Object.fromEntries(groups),
    stage: ids.choice(area.id, 'stage', now.whole.stage),
  };
}

export const stagesOf = ({ now }: Standing, area: string, { collections: { ids } }: Setup) =>
  now?.whole.stages.map(({ id, workflow, planned, finished }) =>
    filled({ id: ids.choice(area, 'stage', id), workflow, planned, finished }),
  );
