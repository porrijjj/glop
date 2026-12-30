/** Takes in everything that is another one than before, from somebody who looked at all files. */
import { type Mark, NEVER_CHANGES, type Whole } from '#backend/files/look.ts';
import { knownAt, type Names, withThese } from '#backend/files/names.ts';
import { isEvent, isIn, isRead } from '#backend/files/places.ts';
import { compareAll } from './correcting.ts';
import { Fetched } from './fetched.ts';
import { type How, onceRead, type Taking } from './how.ts';
import { isSame } from './media.ts';
import { isEmpty, versionOf } from './notes.ts';
import { takingAll } from './take-in-all.ts';
import { marksIn, realOf } from './texts.ts';

type Marks = ReadonlyMap<string, Mark>;
type Found = Map<string, Mark | undefined>;

/** Whoever looks at everything. Both can change while that goes on. */
export interface Looks {
  /** The version there was when it began, or since somebody took in more that it hears of. */
  readonly since: string;
  /** Where somebody took in something since then. What was seen there can be older. */
  readonly names: Names;
}

export interface Seen extends Pick<Whole, 'files' | 'shut'> {
  /** The real mark of every event, from somebody who wants to know whether one changed. */
  readonly events?: Marks | undefined;
}

/** What was taken in: the versions before and after. */
export interface TakenWhole {
  readonly before: string;
  readonly version: string;
  /** Where somebody else took in something newer meanwhile, so what is there now has to be asked once more. */
  readonly again: ReadonlySet<string>;
}

/** Where something is another one than what is known. Of what nobody can look into, everything stays as it was. */
function differences(known: Marks, { files, shut }: Seen, { names }: Looks): Found {
  const folders = [...shut.keys()];
  const found: Found = new Map();
  for (const [place, mark] of files) if (!isSame(known.get(place), mark)) found.set(place, mark);
  for (const place of known.keys())
    if (!files.has(place) && !folders.some((folder) => isIn(place, folder))) found.set(place, undefined);
  const own = new Set([...names].flatMap(([place, isMoved]) => (isMoved ? [place] : [])));
  for (const place of [...knownAt(found.keys(), own), ...names.keys()]) found.delete(place);
  return found;
}

/** Asks for the marks once more, since somebody can have taken in something newer after they were seen. */
async function askAgain({ storage }: Taking, found: Found): Promise<void> {
  const marks = await storage.marks([...found.keys()]);
  for (const place of found.keys()) {
    const mark = marks.get(place);
    found.set(place, mark && isEvent(place) ? NEVER_CHANGES : mark);
  }
}

/** `onRead` hears of each text that was read. For a cache with nothing in it, that is every one there is. */
export async function takeWhole(
  project: Taking,
  seen: Seen,
  { looks, how }: { readonly looks: Looks; readonly how: How },
  onRead?: (count: number) => void,
): Promise<TakenWhole> {
  const { db, storage } = project;
  if (seen.events) await compareAll(db, storage, seen.events, how.ask);
  const { version, known, found, isFirst, isOlder } = await how.ask(() => {
    const now = db.read(() => ({ version: versionOf(db), known: marksIn(db), isFirst: isEmpty(db) }));
    return { ...now, found: differences(now.known, seen, looks), isOlder: now.version !== looks.since };
  });
  if (isOlder) await askAgain(project, found);
  const fetched = new Fetched(storage, seen.events, isFirst);
  const needed = [...found].flatMap(([place, mark]) => (mark && isRead(place) ? [place] : []));
  await fetched.read(needed, onRead);
  for (const [place, mark] of found) {
    const now = realOf(place, { before: known.get(place), mark, fetched });
    if (isSame(known.get(place), now)) found.delete(place);
    else found.set(place, now);
  }
  const again = new Set(fetched.gone);
  for (const place of again) found.delete(place);
  return onceRead({ db, how }, { fetched, needed }, (contents) =>
    db.changing(function* whole() {
      const before = versionOf(db);
      const now = before === version ? known : marksIn(db);
      if (now !== known)
        for (const place of found.keys()) if (!isSame(known.get(place), now.get(place))) again.add(place);
      for (const place of again) found.delete(place);
      const files = withThese({ files: now, shut: seen.shut }, found);
      return { before, version: yield* takingAll({ ...project, contents, fetched }, now, files), again };
    }),
  );
}
