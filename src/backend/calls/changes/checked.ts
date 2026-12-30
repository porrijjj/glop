/**
 * Refuses a change of a record that would break a rule. What is wrong with it already can stay, so it can be corrected step by
 * step.
 */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { inLines, onPage, within } from '#backend/rules/sentence.ts';
import type { SavedStaged } from '#backend/files/read.ts';

export type { ExtensionHere };

/** Gives where it would then stand. `fresh` are files that this change lists for the first time, so nobody has looked at them yet. */
export function checkStaged(
  { look: lookAt, others, setup }: Now,
  here: ExtensionHere,
  after: SavedStaged,
  before?: SavedStaged,
  fresh: readonly { readonly path: string; readonly sha256: string }[] = [],
): Standing {
  const known = new Map(
    fresh.map(({ path, sha256 }) => [placeIn(after.folder ?? '', path), { sha256, lineEndings: [] }]),
  );
  const look = (file: string) => known.get(file) ?? lookAt(file);
  const standsAs = (saved: SavedStaged) => standingOf(saved, { ...here, setup }, { look, others });
  const wrongBefore = before ? standsAs(before).problems.map(onPage) : [];
  const stands = standsAs(after);
  const wrong = stands.problems.filter((problem) => !wrongBefore.includes(onPage(problem)));
  if (wrong.length > 0) throw new Refused(wrong);
  return stands;
}

/** Refuses a record for what is wrong with it. */
export const notFit = ({ problems }: Pick<Standing, 'problems'>, words: (why: string) => string): Refused =>
  new Refused(within(inLines(problems), words));

/** Nobody knows what its records have to be while something is wrong with the types or stages of an extension. */
export function usable(here: ExtensionHere): ExtensionHere {
  if (here.problems.length > 0) throw new Refused(here.problems);
  return here;
}

/** The extension of a record, for whoever changes it. */
export const extensionFor = ({ setup }: Now, { stagedType }: SavedStaged): ExtensionHere =>
  usable(setup.extensionOf(stagedType));
