/**
 * Finds events that somebody corrected by hand, or that Git was still writing. Nobody hears of that by their marks, which are
 * the same for every event, so the text of each that has another real mark than before is compared.
 */
import type { Mark } from '#backend/files/look.ts';
import type { NotRead, Storage } from '#backend/storage/storage.ts';
import type { Database } from './database.ts';
import { isSame } from './media.ts';
import { portionsOf } from './portions.ts';

/** None for one that nobody has read. */
const keptText = (db: Database, place: string): string | undefined =>
  db.all<[string]>('select text from texts where place = ? and text is not null', place)[0]?.[0];

/**
 * Forgets what is kept of an event that says something else now, so whoever takes in something next reads it again. With no mark,
 * it is gone.
 */
export function compare(
  db: Database,
  place: string,
  text: string | NotRead | undefined,
  mark: Mark | null | undefined,
): void {
  const kept = keptText(db, place);
  if (kept !== undefined && kept !== text) db.run('update texts set size = -1, text = null where place = ?', place); // no file is like this
  if (mark) db.run('insert or replace into compared values (?, ?, ?)', place, mark.size, mark.changed);
  else db.run('delete from compared where place = ?', place);
}

/** Those that have another mark than when somebody last made sure. It forgets those that are gone. */
function othersIn(db: Database, events: ReadonlyMap<string, Mark>): [string, Mark][] {
  const before = new Map(
    db
      .all<[string, number, number]>('select place, size, changed from compared')
      .map(([place, size, changed]) => [place, { size, changed }]),
  );
  for (const place of before.keys()) if (!events.has(place)) db.run('delete from compared where place = ?', place);
  return [...events].filter(([place, mark]) => !isSame(before.get(place), mark));
}

/** Compares all there are, given the real mark of each. `ask` says when somebody may use the cache. */
export async function compareAll(
  db: Database,
  storage: Storage,
  events: ReadonlyMap<string, Mark>,
  ask: <Of>(work: () => Of) => Promise<Of>,
): Promise<void> {
  const others = await ask(() => db.change(() => othersIn(db, events)));
  for (const some of portionsOf(others)) {
    const kept = await ask(() => some.map(([place]) => place).filter((place) => keptText(db, place) !== undefined));
    const texts = await storage.texts(kept);
    await ask(() =>
      db.change(() => {
        // One that somebody took in only since then was read after its mark was asked for
        for (const [place, mark] of some) compare(db, place, texts.get(place) ?? keptText(db, place), mark);
      }),
    );
  }
}
