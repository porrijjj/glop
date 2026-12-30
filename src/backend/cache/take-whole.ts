/** Takes in everything that is another one than before, from somebody who looked at all files. */
import type { Mark, Whole } from '#backend/files/look.ts';
import { type Names, withThese } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import { compareAll, withReal } from './correcting.ts';
import { Fetched } from './fetched.ts';
import { type How, onceRead, type Taking } from './how.ts';
import { isEmpty, versionOf } from './notes.ts';
import { takingAll } from './take-in-all.ts';
import { marksIn } from './texts.ts';
import { askAgain, differences, takenSince } from './taken-since.ts';

type Marks = ReadonlyMap<string, Mark>;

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
    return { ...now, found: differences(now.known, seen, looks.names), isOlder: now.version !== looks.since };
  });
  const isSure = !isOlder || (await askAgain(project, found));
  const again = new Set(isSure ? [] : found.keys());
  for (const place of again) found.delete(place);
  const fetched = new Fetched(storage, seen.events, isFirst && how.first !== undefined);
  const needed = [...found].flatMap(([place, mark]) => (mark && places.isRead(place) ? [place] : []));
  await fetched.read(needed, onRead);
  for (const place of fetched.gone) {
    again.add(place);
    found.delete(place);
  }
  return onceRead(project, how, { fetched, needed }, (contents) =>
    db.changing(function* whole() {
      const before = versionOf(db);
      const now = before === version ? known : marksIn(db);
      for (const [place, isTaken] of now === known ? [] : [...takenSince({ db, known, now }, found, fetched)]) {
        found.delete(place);
        if (!isTaken) again.add(place);
      }
      const files = withThese({ files: now, shut: seen.shut }, withReal(now, found, fetched));
      return { before, version: yield* takingAll({ ...project, contents, fetched }, now, files), again };
    }),
  );
}
