/** Makes everything the cache keeps of a record from its files. */
import type { Found } from '#backend/files/look.ts';
import { goesThroughStages, isDeleted, readRecord } from '#backend/files/read.ts';
import { stagedItems } from './staged.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { deletedItem, told, unreadable } from './made/unreadable.ts';
import { byHandItems } from './by-hand.ts';

export function workItems(found: Found, from: From): Item[] {
  const { value: saved, problems } = readRecord(from.texts, found);
  from.texts.doubt(problems);
  if (!saved) return [unreadable(found, { name: undefined, kind: 'unread', problems: told(problems) })];
  if (isDeleted(saved)) return [deletedItem(saved)];
  return goesThroughStages(saved)
    ? stagedItems({ value: saved, problems }, from)
    : byHandItems({ value: saved, problems }, from);
}
