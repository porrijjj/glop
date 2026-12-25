/** What the cache keeps of an asset. */
import type { Item } from '#backend/cache/item.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { Read, SavedAsset } from '#backend/files/read.ts';
import { statusOfAsset } from '#backend/rules/statuses.ts';
import { factsOf, stagesOf } from './asset-facts.ts';
import { type Choosing, coverOfAsset } from './cover.ts';
import { addedFacts, addedWords } from './property-facts.ts';
import { recordItem } from './record.ts';
import type { Standing } from './standing.ts';
import { isLost, told } from './unreadable.ts';

/** What it needs to know besides the asset. */
export interface Around extends Choosing {
  readonly here: ExtensionHere;
  readonly setup: Setup;
}

/** `found` is where it stands. */
export function assetItem(
  { value: saved, problems }: Read<SavedAsset>,
  found: Standing,
  { here, setup, ...by }: Around,
): Item {
  const { text } = saved;
  const { epics, fork, properties } = text;
  const standing: Standing = isLost(problems) ? { ...found, now: undefined } : found;
  const { now } = standing;
  const { ids } = setup.collections;
  const { id, category } = statusOfAsset(standing.asset, now?.whole);
  const area = here.extension.id;
  const cover = coverOfAsset(standing, saved.folder, by);
  const stages = stagesOf(standing, area, setup);
  return recordItem(saved, {
    area,
    type: 'asset',
    status: { id, category },
    choice: ids.choice(area, 'status', id),
    facts: { ...addedFacts(properties, 'asset', setup), ...factsOf(standing, here, setup) },
    words: addedWords(properties, 'asset', setup),
    row: {
      ...(stages && { stages }),
      ...(cover && { cover }),
      ...(fork && now && { fork: { name: fork.origin.name, stage: ids.choice(area, 'stage', fork.stage) } }),
    },
    names: { epics },
    ...(fork && now && { origin: fork.origin.id }),
    ...(now && { steps: Array.from(now.steps.values(), ({ workflow }) => ({ workflow })) }),
    problems: [...told(problems), ...standing.problems],
  });
}
