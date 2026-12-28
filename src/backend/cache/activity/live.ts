/**
 * When the files that somebody is still working on last changed. Only the newest, so a busy maker doesn't fill the activity. Nobody
 * knows who changed them, so it names nobody.
 */
import type { Item } from '#backend/cache/item.ts';
import { placesOf } from '#backend/cache/made/shown.ts';
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { Standing } from '#backend/cache/made/standing.ts';
import { eventItem, madeFor } from './event.ts';
import { stepNames } from './step-names.ts';

export function liveEvents(
  saved: SavedStaged,
  { work: { steps } }: Pick<Standing, 'work'>,
  here: ExtensionHere,
  media: Media,
): Item[] {
  const { folder } = saved;
  if (folder === undefined) return [];
  const nameOf = stepNames(here, saved);
  return steps.flatMap((step) => {
    const dates = placesOf(folder, step.live ?? []).flatMap((place) => media.mark(place)?.changed ?? []);
    if (dates.length === 0) return [];
    const key = keyOf(step);
    const at = new Date(Math.max(...dates));
    return eventItem(saved, {
      id: `${key}.live`,
      at,
      order: at,
      kind: 'updated',
      says: `${nameOf(key)}: file updated`,
      workflowProgress: 'in progress',
      ...madeFor(key, step.live ?? []),
    });
  });
}
