/**
 * When the files that somebody is still working on last changed. Only the newest, so a busy maker doesn't fill the activity. Nobody
 * knows who changed them, so it names nobody.
 */
import type { Item } from '#backend/cache/item.ts';
import { placesOf } from '#backend/cache/made/shown.ts';
import type { Standing } from '#backend/cache/made/standing.ts';
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { attachedTo } from '#backend/rules/files.ts';
import { eventItem, madeFor } from './event.ts';
import { stepNames } from './step-names.ts';

export function editedEvents(
  saved: SavedStaged,
  { now }: Pick<Standing, 'now'>,
  here: ExtensionHere,
  media: Media,
): Item[] {
  const { folder } = saved;
  if (folder === undefined || !now) return [];
  const nameOf = stepNames(here, saved);
  return Array.from(now.steps).flatMap(([key, { step, workflowProgress, isLocked }]) => {
    if (isLocked || workflowProgress === 'done') return [];
    const files = attachedTo(step);
    const at = Math.max(0, ...placesOf(folder, files).flatMap((place) => media.mark(place)?.changed ?? []));
    // Whoever attached them after that said all there is to say
    const said = saved.events.findLast((event) => 'step' in event && event.step === key)?.at.getTime() ?? 0;
    if (at <= said) return [];
    return eventItem(saved, {
      id: `${key}.edited`,
      at: new Date(at),
      order: new Date(at),
      kind: 'updated',
      says: `${nameOf(key)}: file updated`,
      workflowProgress,
      ...madeFor(key, files),
    });
  });
}
