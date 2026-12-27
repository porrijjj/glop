/**
 * Refuses a change of an asset that would break a rule. What is wrong with it already can stay, so it can be corrected step by
 * step.
 */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { inLines, onPage, within } from '#backend/rules/sentence.ts';
import type { SavedAsset } from '#backend/files/read.ts';

export type { ExtensionHere };

/** Gives where it would then stand. `fresh` are files that this change lists for the first time, so nobody has looked at them yet. */
export function checkAsset(
  { db, setup }: Now,
  here: ExtensionHere,
  after: SavedAsset,
  before?: SavedAsset,
  fresh: readonly { readonly path: string; readonly sha256: string }[] = [],
): Standing {
  const known = new Map(
    fresh.map(({ path, sha256 }) => [placeIn(after.folder ?? '', path), { sha256, lineEndings: [] }]),
  );
  const look = (file: string) => known.get(file) ?? fileAt(db, file)?.found;
  const standsAs = (saved: SavedAsset) => standingOf(saved, { ...here, setup }, { look });
  const wrongBefore = before ? standsAs(before).problems.map(onPage) : [];
  const stands = standsAs(after);
  const wrong = stands.problems.filter((problem) => !wrongBefore.includes(onPage(problem)));
  if (wrong.length > 0) throw new Refused(wrong);
  return stands;
}

/** Refuses an asset for what is wrong with it. */
export const notFit = ({ problems }: Pick<Standing, 'problems'>, words: (why: string) => string): Refused =>
  new Refused(within(inLines(problems), words));

/** Nobody knows what its assets have to be while something is wrong with an extension. */
export function usable(here: ExtensionHere): ExtensionHere {
  if (here.problems.length > 0) throw new Refused(here.problems);
  return here;
}

/** The extension of an asset, for whoever changes it. */
export const extensionFor = ({ setup }: Now, { text }: SavedAsset): ExtensionHere =>
  usable(setup.extensionOf(text.type));
