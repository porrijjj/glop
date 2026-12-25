/** What the cache keeps of an asset. */
import type { Item } from '#backend/cache/item.ts';
import type { Media } from '#backend/cache/media.ts';
import type { AreaHere, Setup } from '#backend/cache/setup.ts';
import type { Read, SavedAsset } from '#backend/files/read.ts';
import { factsOf, stagesOf, statusOf } from './asset-facts.ts';
import { changedAt } from './on-disk.ts';
import { recordItem, spanOf } from './record.ts';
import type { Standing } from './standing.ts';
import { told } from './unreadable.ts';

/** What it needs to know besides the asset. */
export interface Around {
  readonly here: AreaHere;
  readonly setup: Setup;
  readonly media: Media;
}

/** `found` is where it stands. */
export function assetItem(
  { value: saved, problems }: Read<SavedAsset>,
  found: Standing,
  { here, setup, media }: Around,
): Item {
  const { text, events, folder } = saved;
  const { epics, fork } = text;
  // What can't be read may be what says where it stands
  const standing: Standing = problems.length > 0 ? { ...found, now: undefined } : found;
  const { asset, now } = standing;
  const { ids } = setup.collections;
  const status = statusOf(standing);
  const [created] = spanOf(events.map((event) => event.at.getTime()));
  const area = here.area.id;
  const stages = stagesOf(standing, area, setup);
  return recordItem(saved, {
    area,
    type: 'asset',
    status,
    choice: ids.choice(area, 'status', status.id),
    at: now && (changedAt(asset, folder, media) ?? created),
    facts: factsOf(standing, here, setup),
    row: {
      ...(stages && { stages }),
      ...(fork && now && { fork: { name: fork.origin.name, stage: ids.choice(area, 'stage', fork.stage) } }),
    },
    names: { epics },
    ...(fork && now && { origin: fork.origin.id }),
    ...(now && { steps: Array.from(now.steps.values(), ({ workflow }) => ({ workflow })) }),
    problems: [...told(problems), ...standing.problems],
  });
}
