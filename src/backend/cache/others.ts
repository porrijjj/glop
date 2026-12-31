/** Finds the other records that one goes by, such as the work whose files it uses. */
import { type Read, readRecord, type SavedRecord } from '#backend/files/read.ts';
import type { Database } from './database.ts';
import { inSql, WORK } from './item.ts';
import { Kept } from './kept.ts';
import type { Reads } from './made/standing.ts';
import type { Media } from './media.ts';
import { shutIn } from './notes.ts';
import type { Its } from './records.ts';
import { foldersIn, several, severalKept } from './several.ts';
import type { Texts } from './texts.ts';

type Saved = Read<SavedRecord | undefined>;

/** A record as it was taken in last. */
function keptAs(db: Database, id: string): Saved | undefined {
  const [row] = db.all<[string | null, string | null]>(
    `select row ->> '$.place', row ->> '$.folder' from items where id = ? and kind in ${inSql(WORK)}`,
    id,
  );
  const [place, folder] = row ?? [];
  if (typeof place !== 'string') return severalKept(db, id);
  const files = Kept.of(db, place);
  return readRecord(files, { id, place, files: [...files.places.keys()], folder: folder ?? undefined });
}

/** Each record is read once, however many go by it. */
function once(read: (id: string) => Saved | undefined): Reads['others']['record'] {
  const known = new Map<string, Saved | undefined>();
  return (id) => {
    if (!known.has(id)) known.set(id, read(id));
    return known.get(id);
  };
}

/** As everything was taken in last. */
export const othersKept = (db: Database, look: Reads['look']): Reads['others'] => ({
  look,
  shut: shutIn(db),
  record: once((id) => keptAs(db, id)),
});

/** As they are now, for whoever takes in some of them. What nobody takes in right now is still what it was. */
export function othersTaken(
  db: Database,
  { texts, media }: { readonly texts: Texts; readonly media: Media },
  { outlined: { records }, before }: Its,
): Reads['others'] {
  let all: Map<string, string[]> | undefined;
  const folders = () => (all ??= foldersIn(texts.places.keys()));
  return {
    look: media.known,
    shut: texts.shut,
    record: once((id) => {
      const found = records.get(id);
      if (found) return readRecord(texts, found);
      const wrong = several(id, folders().get(id) ?? []);
      return wrong ?? (before.has(id) ? undefined : keptAs(db, id)); // the cache still has one that is gone just now
    }),
  };
}
