/** When somebody last changed the files they are still working on. Only the newest, so a busy maker doesn't fill the activity. */
import type { Item } from '#backend/cache/item.ts';
import { placesOf } from '#backend/cache/made/shown.ts';
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { whoFrom } from '#backend/files/who.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Standing } from '#backend/cache/made/standing.ts';
import { eventItem, madeFor } from './event.ts';
import { stepNames } from './step-names.ts';

export function liveEvents(
  saved: SavedAsset,
  { asset: { steps }, history }: Pick<Standing, 'asset' | 'history'>,
  here: ExtensionHere,
  media: Media,
): Item[] {
  const { id, folder, text } = saved;
  if (folder === undefined) return [];
  const nameOf = stepNames(here, saved);
  return steps.flatMap((step) => {
    const dates = placesOf(folder, step.live ?? []).flatMap((place) => media.mark(place)?.changed ?? []);
    if (dates.length === 0) return [];
    const key = keyOf(step);
    const at = new Date(Math.max(...dates));
    const by = history.assignee(key);
    return eventItem(
      { id, type: 'asset', assetType: text.type },
      {
        id: `${key}.live`,
        at,
        order: at,
        kind: 'updated',
        says: `${nameOf(key)}: file updated`,
        workflow: 'in progress',
        ...madeFor(key, step.live ?? []),
        ...(by && { who: whoFrom(by) }),
      },
    );
  });
}
