/** What taking in a few records and taking in all of them have in common. */
import { readShared, type Shared } from '#backend/files/read.ts';
import { hashOf } from '#backend/rules/hash.ts';
import type { Database, Steps } from './database.ts';
import type { Installed } from './from.ts';
import { fromFor } from './from-for.ts';
import type { Around } from './how.ts';
import { Media } from './media.ts';
import { newVersionOf, versionOf } from './notes.ts';
import { type Its, Records } from './records.ts';
import type { Texts } from './texts.ts';

/** The same as long as the `Setup` that comes of it is, given the same extensions on this computer. */
const markOf = ({ project, statuses, properties, users, lost }: Shared): string =>
  hashOf(JSON.stringify([project?.extensions, statuses, properties, [...users], lost]));

/** Without the folders outside of projects, since what is in there shows by itself, like in any other file that a record lists. */
export const hashOfInstalled = (installed: Installed): string =>
  hashOf(JSON.stringify({ ...installed, outside: undefined }));

export const mediaIn = ({ db, contents }: Around): Media => new Media(db, contents);

/** What the records that somebody takes in are made from. */
interface Of extends Its {
  readonly texts: Texts;
  readonly media: Media;
}

/** The records that somebody takes in. `shared` stays the same as long as all that they share does. */
export function making({ db, installed }: Around, { texts, media, ...its }: Of) {
  const { value, problems } = readShared(texts);
  const from = fromFor({ db, installed }, value, { texts, media, ...its });
  const records = new Records(db, from, its);
  const shared = `${hashOfInstalled(installed)} ${markOf(value)}`;
  return { records, shared, problems, notices: from.setup.notices };
}

/** Saves what was found out about the files, once all records are taken in. */
export function* saved(
  db: Database,
  records: Records,
  { texts, media }: { readonly texts: Texts; readonly media: Media },
  isOther: boolean,
): Steps<string> {
  media.contents.refuseMissing();
  const changed = yield* records.finish();
  yield* texts.save();
  const isNews = (yield* media.save(records.dropped)) || texts.isNews();
  if (isOther || isNews || changed.size > 0) yield* newVersionOf(db, changed);
  return versionOf(db);
}
