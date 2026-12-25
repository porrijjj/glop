/** Saves what is planned for an asset, unless that would break a rule. Each says whether there was anything to save. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { partAt, textOf } from '#backend/files/places.ts';
import { checkAsset } from './checked.ts';
import type { GoingOn } from './part-text.ts';

type Own = Pick<GoingOn, 'saved' | 'here'>;

export function saveSteps(now: Now, { saved, here }: Own, steps: formats.Asset['steps'], all: Change): boolean {
  all.edit(formats.asset, textOf('assets', saved.place), (text) => ({ ...text, steps }));
  checkAsset(now, here, { ...saved, text: { ...saved.text, steps } }, saved);
  return all.writes.length > 0;
}

/** Also one that isn't there yet, or no more. */
export function savePart(now: Now, { saved, here }: Own, id: string, part: formats.Part, all: Change): boolean {
  const place = partAt(saved.place, id);
  if (saved.parts.has(id)) all.edit(formats.part, place, () => part);
  else all.add(formats.part, place, part);
  const parts = new Map(saved.parts).set(id, part);
  if (part.deleted) parts.delete(id);
  checkAsset(now, here, { ...saved, parts }, saved);
  return all.writes.length > 0;
}
