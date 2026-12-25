/** Refuses a change of an asset that would break a rule. What is wrong with it already can stay, so it can be corrected step by step. */
import { standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { AreaHere } from '#backend/cache/setup.ts';
import { fileAt } from '#backend/cache/stored.ts';
import type { SavedAsset } from '#backend/files/read.ts';

export function checkAsset({ db, setup }: Now, here: AreaHere, after: SavedAsset, before?: SavedAsset): void {
  const look = (file: string) => fileAt(db, file)?.found;
  const wrongIn = (saved: SavedAsset) => standingOf(saved, { ...here, team: setup.team }, { look }).problems;
  const known = before ? wrongIn(before) : [];
  const wrong = wrongIn(after).filter((problem) => !known.includes(problem));
  if (wrong.length > 0) throw new Refused(wrong.join('\n'));
}

/** The area of an asset. While it isn't installed, nobody knows the rules of its assets. */
export function areaOf({ setup }: Now, area: string): AreaHere {
  const here = setup.areas.get(area);
  if (!here) throw new Refused(`Nobody here knows the area ${area}, so install its extension first`);
  return here;
}
