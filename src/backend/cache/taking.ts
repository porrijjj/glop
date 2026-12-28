/** What taking in a few records and taking in all of them have in common. */
import { readShared, type Shared } from '#backend/files/read.ts';
import { hashOf } from './content.ts';
import type { Contents } from './contents.ts';
import type { Database } from './database.ts';
import { type Installed, typesFor } from './from.ts';
import { isAnyBroughtChanged, Media } from './media.ts';
import { newVersion, note, versionOf } from './notes.ts';
import { Records, type Source } from './records.ts';
import { setupOf } from './setup.ts';
import type { Texts } from './texts.ts';

export interface Around {
  readonly db: Database;
  readonly root: string;
  readonly installed: Installed;
  readonly contents: Contents | undefined;
}

/** The same as long as the `Setup` that comes of it is, given the same extensions on this computer. */
const markOf = ({ project, statuses, properties, users, tags, lost }: Shared): string =>
  hashOf(JSON.stringify([project?.extensions, statuses, properties, [...users], [...tags], lost]));

export const hashOfInstalled = (installed: Installed): string => hashOf(JSON.stringify(installed));

/** Whether there is something new to take in outside of the project. */
export const isOtherInstalled = (db: Database, root: string, installed: Installed): boolean =>
  note(db, 'installed') !== hashOfInstalled(installed) || isAnyBroughtChanged(db, root, installed);

export const mediaIn = ({ db, root, installed, contents }: Around): Media => new Media(root, installed, db, contents);

/** What the records that somebody takes in are made from. */
interface Of {
  readonly texts: Texts;
  readonly media: Media;
  /** What there is of them by now. */
  readonly before: ReadonlyMap<string, Source>;
}

/** The records that somebody takes in. `shared` stays the same as long as all that they share does. */
export function making({ db, installed }: Around, { texts, media, before }: Of) {
  const { value, problems } = readShared(texts);
  const setup = setupOf(value, installed);
  const records = new Records(db, { texts, media, setup, types: typesFor(installed, setup) }, before);
  const shared = `${hashOfInstalled(installed)} ${markOf(value)}`;
  return { records, shared, problems, notices: setup.notices };
}

/** Saves what was found out about the files, once all records are taken in. */
export function saved(
  db: Database,
  records: Records,
  { texts, media }: { readonly texts: Texts; readonly media: Media },
  isOther: boolean,
): string {
  media.contents.refuseUnread();
  const changed = records.finish();
  texts.save();
  const isNews = media.save(records.dropped) || texts.isNews();
  if (isOther || isNews || changed.size > 0) newVersion(db, changed);
  return versionOf(db);
}
