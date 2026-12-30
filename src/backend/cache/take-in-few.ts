/** Takes in only the records that something changed in. */
import { outline } from '#backend/files/look.ts';
import { type Differences, type Names } from '#backend/files/names.ts';
import type { Steps } from './database.ts';
import { note, versionOf } from './notes.ts';
import { sourcesIn } from './records.ts';
import { someIn } from './some.ts';
import type { Around } from './how.ts';
import { hashOfInstalled, making, mediaIn, saved } from './taking.ts';
import { Texts } from './texts.ts';

/** None when it can matter to others. Then nothing is another one yet. */
export function* takingFew(around: Around, found: Differences, names: Names): Steps<string | undefined> {
  const { db, installed, fetched } = around;
  const isKnown = note(db, 'installed') === hashOfInstalled(installed);
  const some = isKnown ? someIn(db, found, names) : undefined;
  if (!some) return undefined;
  if (some.ids.length === 0) return versionOf(db);
  const texts = new Texts(db, some.before, { files: some.files, shut: new Map() }, fetched);
  const media = mediaIn(around);
  const { records, shared } = making(around, { texts, media, before: sourcesIn(db, some.ids) });
  const outlined = outline(texts);
  if (note(db, 'shared') !== shared || outlined.problems.length > 0) return undefined;
  yield* records.takeSome(outlined, shared);
  return yield* saved(db, records, { texts, media }, false);
}
