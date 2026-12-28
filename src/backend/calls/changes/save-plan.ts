/** Saves what is planned for a record, unless that would break a rule. Each says whether there was anything to save. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { putPart } from '#backend/files/parts.ts';
import { textOf } from '#backend/files/places.ts';
import { checkStaged } from './checked.ts';
import type { GoingOn } from './part-text.ts';

type Own = Pick<GoingOn, 'saved' | 'here'>;

export function saveSteps(now: Now, { saved, here }: Own, steps: formats.StagedWork['steps'], all: Change): boolean {
  all.edit(formats.staged(saved.type), textOf(saved.place), (text) => ({ ...text, steps }));
  checkStaged(now, here, { ...saved, text: { ...saved.text, steps } }, saved);
  return all.writes.length > 0;
}

/** Also one that isn't there yet, or no more. */
export function savePart(now: Now, { saved, here }: Own, id: string, part: formats.Part, all: Change): boolean {
  putPart(all, saved.place, id, part);
  const parts = new Map(saved.parts).set(id, part);
  if (part.deleted) parts.delete(id);
  checkStaged(now, here, { ...saved, parts }, saved);
  return all.writes.length > 0;
}
