/**
 * Finds events that somebody corrected by hand, or that Git was still writing. Nobody hears of that by their marks, which are
 * the same for every event, so the text of each that has another real mark than before is compared.
 */
import { tooEarly } from '#backend/files/clock.ts';
import { isSame, type Mark } from '#backend/files/look.ts';
import type { Differences } from '#backend/files/names.ts';
import * as places from '#backend/files/places.ts';
import type { NotRead, Storage } from '#backend/storage/storage.ts';
import type { Database } from './database.ts';
import type { Fetched } from './fetched.ts';
import type { Row } from './media.ts';
import { NotFetched } from './not-fetched.ts';
import { portionsOf } from './portions.ts';

/** What tells whether an event with a problem was corrected. One from the future is another one once its time has come. */
export function markOfEvent(place: string, { size, changed }: Mark): Mark {
  const at = places.eventNamed(place)?.at;
  return { size: at && tooEarly(at) !== undefined ? 0 : size, changed };
}

/**
 * The marks that count of what a storage says there is. An event that had a problem, or that somebody corrected, has its real
 * one, so that everybody sees it change. `known` is what the cache knows right now, while nobody else can change it.
 */
export const withReal = (known: ReadonlyMap<string, Mark>, found: Differences, fetched: Fetched): Differences =>
  new Map(
    Array.from(found, ([place, mark]) => {
      const before = known.get(place);
      if (!mark || !before || !places.isEvent(place) || isSame(before, mark)) return [place, mark];
      const real = fetched.mark(place);
      if (real === undefined) throw new NotFetched([place]);
      return [place, real ? markOfEvent(place, real) : mark];
    }),
  );

/**
 * Forgets what is kept of an event that says something else now, so whoever takes in something next reads it again. With no mark,
 * it is gone. One that nobody has read is only made sure of by whoever reads it.
 */
export function compare(
  db: Database,
  place: string,
  text: string | NotRead | undefined,
  mark: Mark | null | undefined,
): void {
  const kept = db.one('select text from texts where place = ? and text is not null', place);
  if (kept === undefined) return;
  if (mark && kept === text)
    db.run('update texts set real_size = ?, real_changed = ? where place = ?', mark.size, mark.changed, place);
  else
    db.run(
      'update texts set size = -1, real_size = null, real_changed = null, text = null where place = ?', // no file is like this
      place,
    );
}

/** The real marks of all files that somebody has read, which only events have. */
export const realIn = (db: Database): Map<string, Mark> =>
  new Map(
    db
      .all<Row>('select place, real_size, real_changed from texts where text is not null')
      .map(([place, size, changed]) => [place, { size: size ?? 0, changed: changed ?? 0 }]),
  );

/** Compares all there are, given the real mark of each. `ask` says when somebody may use the cache. */
export async function compareAll(
  db: Database,
  storage: Storage,
  events: ReadonlyMap<string, Mark>,
  ask: <Of>(work: () => Of) => Promise<Of>,
): Promise<void> {
  const others = Array.from(await ask(() => realIn(db))).flatMap(([place, known]) => {
    const mark = events.get(place);
    return mark && !isSame(known, mark) ? [[place, mark] as const] : [];
  });
  for (const some of portionsOf(others)) {
    const texts = await storage.texts(some.map(([place]) => place));
    await ask(() =>
      db.change(() => {
        for (const [place, mark] of some) compare(db, place, texts.get(place), mark);
      }),
    );
  }
}
