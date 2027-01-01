/** What the cache keeps of work that somebody moves by hand. It never meets the rules about steps, so a lot of it stays fast. */
import type { Read, SavedByHand } from '#backend/files/read.ts';
import { byHandEvents } from './activity/by-hand.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { shownIn } from './made/shown.ts';
import { byHandItem } from './made/by-hand.ts';

export function byHandItems(saved: Read<SavedByHand>, { media, setup, types }: From): Item[] {
  const { value } = saved;
  media.know(shownIn(value.place, value.events, value.text.files));
  const item = byHandItem(saved, { setup, media, types });
  // Nobody knows what happened to one that can't be read
  return [item, ...(item.type === undefined ? [] : byHandEvents(value, setup))];
}
