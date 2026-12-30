/** Takes in only the records that something changed in. */
import { type Look, type Mark, outline } from '#backend/files/look.ts';
import { type Differences, type Names } from '#backend/files/names.ts';
import type { Steps } from './database.ts';
import { note, versionOf } from './notes.ts';
import { needListed } from './media.ts';
import { sourcesIn } from './records.ts';
import { someIn } from './some.ts';
import type { Around } from './how.ts';
import { hashOfInstalled, making, mediaIn, saved } from './taking.ts';
import { Texts } from './texts.ts';

/** Only these records, given the files there were of them and those there are now. */
export function fewIn(around: Around, ids: readonly string[], known: ReadonlyMap<string, Mark>, files: Look) {
  const { db, contents, fetched } = around;
  needListed(db, contents, ids);
  const texts = new Texts(db, known, files, fetched);
  const media = mediaIn(around);
  const outlined = outline(texts);
  const { records, shared } = making(around, { texts, media, outlined, before: sourcesIn(db, ids) });
  return { records, shared, texts, media, problems: outlined.problems };
}

/** None when it can matter to others. Then nothing is another one yet. */
export function* takingFew(around: Around, found: Differences, names: Names): Steps<string | undefined> {
  const { db, installed } = around;
  const isKnown = note(db, 'installed') === hashOfInstalled(installed);
  const some = isKnown ? someIn(db, found, names) : undefined;
  if (!some) return undefined;
  if (some.ids.length === 0) return versionOf(db);
  const { records, shared, problems, ...read } = fewIn(around, some.ids, some.before, { ...some, shut: new Map() });
  if (note(db, 'shared') !== shared || problems.length > 0) return undefined;
  yield* records.takeSome(shared);
  return yield* saved(db, records, read, false);
}
