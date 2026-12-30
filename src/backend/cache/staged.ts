/** What the cache keeps of work that goes through stages. */
import type { Read, SavedStaged } from '#backend/files/read.ts';
import { stagedEvents } from './activity/staged.ts';
import { editedEvents } from './activity/edited.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { stagedItem } from './made/staged.ts';
import { shownIn } from './made/shown.ts';
import { standingOf } from './made/standing.ts';

export function stagedItems(
  { value: saved, problems }: Read<SavedStaged>,
  { media, setup, types, others }: From,
): Item[] {
  const here = setup.extensionOf(saved.stagedType);
  if (saved.folder !== undefined) media.know(shownIn(saved.folder, saved.events, saved.text.fork?.made_from));
  const standing = standingOf(saved, { ...here, setup }, { look: (place) => media.look(place), others });
  return [
    stagedItem({ value: saved, problems }, standing, { here, setup, media, types }),
    ...stagedEvents(saved, { work: standing.recorded, ever: standing.ever }, here, setup),
    ...editedEvents(saved, standing, here, media),
  ];
}
