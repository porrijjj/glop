/** Asks a storage about a few places, and says what of it counts once somebody takes it in. */
import type { Mark } from '#backend/files/look.ts';
import type { Differences, Names } from '#backend/files/names.ts';
import { isEvent } from '#backend/files/places.ts';
import { compare } from './correcting.ts';
import type { Database } from './database.ts';
import { Fetched } from './fetched.ts';
import type { How, Taking } from './how.ts';
import { foldersIn, foundAt, isStill, keptAt, unreadIn, withFolders } from './named-places.ts';
import { realOf } from './texts.ts';

/** A few places, with all that somebody asked about them. */
export interface Asked {
  readonly names: Names;
  /** What the cache knew of them before. */
  readonly before: ReadonlyMap<string, Mark>;
  /** What is there now, and nothing for each file that is gone. */
  readonly found: ReadonlyMap<string, Mark | undefined>;
  readonly fetched: Fetched;
  readonly needed: readonly string[];
}

/** Asks about these places. None when only a look at everything can tell, and `late` where that has to be asked once more. */
export async function asked(
  { db, storage }: Taking,
  how: How,
  wanted: Names,
): Promise<Asked | { readonly late: readonly string[] } | undefined> {
  const folders = await storage.inside(foldersIn(wanted));
  const { names, before } = await how.ask(() => {
    const all = withFolders(db, wanted, folders);
    return { names: all, before: keptAt(db, all) };
  });
  const now = await storage.now(names);
  if (!now) return undefined;
  // Only of what came or went somebody knows what was in it before
  const late = [...now.gone].filter((place) => names.get(place) !== true);
  if (late.length > 0) return { late };
  const found = foundAt(before, now);
  const fetched = new Fetched(storage);
  // An event never changes by itself, so one that somebody named was corrected, or Git is done with it now
  const events = [...now.files.keys()].filter((place) => isEvent(place) && names.has(place));
  const needed = [...new Set([...events, ...(await how.ask(() => unreadIn(db, found)))])];
  await fetched.read(needed);
  return fetched.gone.length > 0 ? { late: fetched.gone } : { names, before, found, fetched, needed };
}

/** What there is now at these places, with the real mark of each event that was known by one. */
export const withReal = ({ before, found, fetched }: Asked): Differences =>
  new Map(Array.from(found, ([place, mark]) => [place, realOf(place, { before: before.get(place), mark, fetched })]));

/** Whether nobody took in anything newer at these places since somebody asked. */
export const isStillSo = (db: Database, { names, before }: Asked): boolean => isStill(before, keptAt(db, names));

/** Forgets what is kept of the events among them that say something else now. */
export function compareNamed(db: Database, { names, found, fetched }: Asked): void {
  for (const place of names.keys())
    if (isEvent(place)) compare(db, place, fetched.text(place), found.get(place) && fetched.mark(place));
}
