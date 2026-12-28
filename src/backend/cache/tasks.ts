/** What the cache keeps of work that somebody moves by hand. It never meets the rules about steps, so a lot of it stays fast. */
import type { Read, SavedTask } from '#backend/files/read.ts';
import { taskEvents } from './activity/task.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { shownIn } from './made/shown.ts';
import { taskItem } from './made/task.ts';

export function taskItems(saved: Read<SavedTask>, { media, setup, types }: From): Item[] {
  const { value } = saved;
  media.know(shownIn(value.place, value.events, value.text.files));
  const item = taskItem(saved, { setup, media, types });
  // Nobody knows what happened to one that can't be read
  return [item, ...(item.type === undefined ? [] : taskEvents(value, setup))];
}
