/**
 * Keeps a Glopper away from a project that another one saved, before it writes anything there.
 *
 * Every file says its own `format`, which is how to read that file. The project has a number as well, for all of them
 * together: its edition. A Glopper that doesn't know it can't use anything in the project. It rises by one, once for each
 * release, when the format of any kind of file does, and also when an older Glopper would refuse what this one writes, such
 * as a new field.
 *
 * A whole new kind of file doesn't raise it when the last release ignores that and still works in the project. Somebody has to
 * try that with the last release first, and `edition.test.ts` lists each of them until the next one.
 *
 * Whoever raises a number keeps to three rules, since Git can bring an old file into a new project at any time:
 *
 * 1. A new format never gives a field or a value that was there before another meaning. It uses another name. Git can mix an
 *    old and a new version of one file, which then says the new number while a line in it is old. That has to be refused, and
 *    never misread.
 * 2. Whatever converts a project writes its edition last. When it stops halfway, the project still counts as older, nobody
 *    can work in it, and running it again does the rest. So it leaves every file alone that it has converted before.
 * 3. It can also run on a project that has the new edition already, for old files that came in with a merge.
 *
 * Nothing converts a project yet. What does would begin where `whyOther` finds an older one.
 *
 * While the last release could still use everything in a project, that keeps the edition of that release, so nobody has to
 * update for what nobody uses. It gets a newer one with the first thing that needs it, see `needEdition`.
 */
import { z } from 'zod';
import { parsed, Unreadable } from './json.ts';

/** Those that this Glopper reads and writes, the oldest first. A new project begins with that one. */
export const EDITIONS = [7, 8] as const;
export const [OLDEST] = EDITIONS;
type Edition = (typeof EDITIONS)[number];
/**
 * What needs a newer one than the oldest: a file of a comment with others that it needs, a file with the program that opens it,
 * and a file in a folder outside of the project.
 */
export const WITH_NEEDED = 8 satisfies Edition;
export const WITH_PROGRAM = 8 satisfies Edition;
export const WITH_OUTSIDE = 8 satisfies Edition;
/** The release that was the first to read each of these. */
const SINCE: Readonly<Partial<Record<Edition, string>>> = { [WITH_NEEDED]: '0.4.0' };

/** Only this field, since any other can be another one there. */
const SAYS = z.looseObject({ edition: z.int().default(0) });

/** None when it is one that this Glopper doesn't know. */
const editionIn = (text: string): Edition | undefined => {
  const says = SAYS.safeParse(parsed(text)).data?.edition;
  return EDITIONS.find((one) => one === says);
};

/** The release that somebody needs from now on for a project whose project.json said one thing and now says another. None when that stays as it was. */
export function newlyNeeded(before: string, now: string): string | undefined {
  const edition = editionIn(now);
  return edition === undefined || edition === editionIn(before) ? undefined : SINCE[edition];
}

/**
 * Why this Glopper can't use a project, by the text of its project.json. None as well when nobody can read that, which
 * is said where it is read as a whole.
 */
export function whyOther(text: () => string): string | undefined {
  try {
    const its = SAYS.safeParse(parsed(text())).data?.edition;
    if (its === undefined || EDITIONS.some((one) => one === its)) return undefined;
    return its > OLDEST
      ? 'This project requires a newer version of Glopper. Update Glopper to open it'
      : 'This project was saved with an older version of Glopper and cannot be opened by this version';
  } catch (error) {
    if (error instanceof Unreadable || (error instanceof Error && 'code' in error)) return undefined;
    throw error;
  }
}
