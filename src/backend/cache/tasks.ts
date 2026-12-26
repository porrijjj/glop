/** Makes everything the cache keeps of a task from its files. */
import type { Found } from '#backend/files/look.ts';
import { isDeleted, readTask } from '#backend/files/read.ts';
import { taskEvents } from './activity/task.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { deletedItem } from './made/unreadable.ts';
import { shownIn } from './made/shown.ts';
import { taskItem } from './made/task.ts';

export function taskItems(found: Found, { texts, media, setup, types }: From): Item[] {
  const saved = readTask(texts, found);
  texts.doubt(saved.problems);
  if (saved.value && isDeleted(saved.value)) return [deletedItem(saved.value, saved.value.text.type)];
  if (saved.value) media.know(shownIn(found.place, saved.value.events, saved.value.text.files));
  const item = taskItem(found, saved, { setup, media, types });
  // Nobody knows what happened to one that can't be read
  return [item, ...(saved.value && item.type !== undefined ? taskEvents(saved.value, setup) : [])];
}
