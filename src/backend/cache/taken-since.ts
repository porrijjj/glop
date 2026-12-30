/** What is another one than before, for somebody who saw all files while others can take in something newer. */
import { idIn } from '#backend/files/ids.ts';
import type { Mark, Whole } from '#backend/files/look.ts';
import { knownAt, type Names } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import { whyNoFile } from '#backend/files/shut.ts';
import { realIn } from './correcting.ts';
import { type Database, folded } from './database.ts';
import type { Fetched } from './fetched.ts';
import type { Taking } from './how.ts';
import { isSame } from './media.ts';

type Marks = ReadonlyMap<string, Mark>;
/** Where something is another one than what is known, and nothing for each file that is gone. */
export type Found = Map<string, Mark | undefined>;

/**
 * `names` is where somebody took in something since then. Of what nobody can look into, everything stays as it was,
 * unless there is no file at all.
 */
export function differences(known: Marks, { files, shut }: Pick<Whole, 'files' | 'shut'>, names: Names): Found {
  const folders = [...shut].flatMap(([place, code]) => (whyNoFile(code) === undefined ? [place] : []));
  const found: Found = new Map();
  for (const [place, mark] of files) if (!isSame(known.get(place), mark)) found.set(place, mark);
  for (const place of known.keys())
    if (!files.has(place) && !folders.some((folder) => places.isIn(place, folder))) found.set(place, undefined);
  const own = new Set([...names].flatMap(([place, isMoved]) => (isMoved ? [place] : [])));
  for (const place of [...knownAt(found.keys(), own), ...names.keys()]) found.delete(place);
  return found;
}

/**
 * Asks once more what is there, since somebody can have taken in something newer after it was seen. It goes by the names as they
 * are now, or a folder that only changed its capitals would count twice. Says whether anybody can tell.
 */
export async function askAgain({ storage }: Taking, found: Found): Promise<boolean> {
  const seen = await storage.now(new Map(Array.from(found.keys(), (place) => [place, false])));
  const now = seen?.shut.size === 0 ? seen : undefined;
  for (const place of found.keys()) found.set(place, now?.files.get(place));
  return now !== undefined;
}

/** The same for all files of a record, wherever its folder is, and for all names that only differ in their capitals. */
const whose = (place: string): string => idIn(places.recordOf(place) ?? '') ?? folded(place);

/** Those that somebody else took in since, unless that is the very same. Of each other one, what is there has to be asked once more. */
export function* takenSince(
  { db, known, now }: { readonly db: Database; readonly known: Marks; readonly now: Marks },
  found: Found,
  fetched: Fetched,
): Iterable<readonly [place: string, isSame: boolean]> {
  const others = new Set<string>();
  for (const place of new Set([...known.keys(), ...now.keys()]))
    if (!isSame(known.get(place), now.get(place))) others.add(whose(place));
  const real = realIn(db);
  const isRead = (place: string) => !real.has(place) || isSame(real.get(place), fetched.mark(place) ?? undefined);
  for (const [place, mark] of found)
    if (others.has(whose(place)))
      yield [place, isSame(now.get(place), mark) && (!places.isEvent(place) || isRead(place))];
}
