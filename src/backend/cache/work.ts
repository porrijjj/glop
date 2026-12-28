/** Makes everything the cache keeps of a record from its files. */
import type { Found } from '#backend/files/look.ts';
import { kindOf } from '#backend/files/places.ts';
import { goesThroughStages, isDeleted, readRecord } from '#backend/files/read.ts';
import { assetItems } from './assets.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { deletedItem, told, unreadable } from './made/unreadable.ts';
import { taskItems } from './tasks.ts';

export function workItems(found: Found, from: From): Item[] {
  const { value: saved, problems } = readRecord(from.texts, found);
  from.texts.doubt(problems);
  // Nobody knows its type, so it is in the list that its folder is for
  if (!saved) return [unreadable(found, { name: undefined, kind: kindOf(found.place), problems: told(problems) })];
  if (isDeleted(saved)) return [deletedItem(saved)];
  return goesThroughStages(saved)
    ? assetItems({ value: saved, problems }, from)
    : taskItems({ value: saved, problems }, from);
}
