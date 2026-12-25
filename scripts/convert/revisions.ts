/** Gives an asset the revisions of today, in which a file has no name, so what was approved stays approved. */
import { renewed } from '#backend/answers/old-revisions.ts';
import { Unreadable } from '#backend/files/json.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { Area } from '#backend/rules/shapes.ts';
import type { OldRecordOfAsset } from './assets.ts';

export function withRevisions(old: OldRecordOfAsset, areas: readonly Area[]): OldRecordOfAsset {
  const { said, reviews } = old;
  const area = areas.find((one) => one.id === said.area);
  if (!area) throw new Unreadable(`it belongs to the area ${said.area}, so name the area.json of that area too`);
  try {
    return { ...old, said: renewed(said, area, said), reviews: renewed(reviews, area, said) };
  } catch (error) {
    throw error instanceof Invalid ? new Unreadable(error.message) : error;
  }
}
