/**
 * Refuses a change of an asset that would break a rule. What is wrong with it already can stay, so it can be corrected step by
 * step.
 */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { AreaHere } from '#backend/cache/setup.ts';
import { fileAt } from '#backend/cache/stored.ts';
import type { SavedAsset } from '#backend/files/read.ts';

export type { AreaHere };

/** Gives where it would then stand. `fresh` are files that this change lists for the first time, so nobody has looked at them yet. */
export function checkAsset(
  { db, setup }: Now,
  here: AreaHere,
  after: SavedAsset,
  before?: SavedAsset,
  fresh: readonly { readonly path: string; readonly sha256: string }[] = [],
): Standing {
  const known = new Map(
    fresh.map(({ path, sha256 }) => [placeIn(after.folder ?? '', path), { sha256, lineEndings: [] }]),
  );
  const look = (file: string) => known.get(file) ?? fileAt(db, file)?.found;
  const standsAs = (saved: SavedAsset) => standingOf(saved, { ...here, team: setup.team }, { look });
  const wrongBefore = before ? standsAs(before).problems : [];
  const stands = standsAs(after);
  const wrong = stands.problems.filter((problem) => !wrongBefore.includes(problem));
  if (wrong.length > 0) throw new Refused(wrong.join('\n'));
  return stands;
}

/** Nobody knows what its assets have to be while something is wrong with an area. */
export function usable(here: AreaHere): AreaHere {
  if (here.problems.length > 0) throw new Refused(here.problems.join('\n'));
  return here;
}

/** The area of an asset. Without its extension, nobody knows the rules of its assets. */
export function areaOf({ setup }: Now, area: string): AreaHere {
  const here = setup.areas.get(area);
  if (!here) throw new Refused(setup.without.get(area) ?? `This project has no extension with the area ${area}`);
  return usable(here);
}
