/** Takes in only the records that something changed in. */
import { inOrder, outline } from '#backend/files/look.ts';
import type { Differences, Names } from '#backend/files/look-some.ts';
import type { Steps } from './database.ts';
import { note, versionOf } from './notes.ts';
import { sourcesIn } from './records.ts';
import { someIn } from './some.ts';
import { type Around, hashOfInstalled, making, mediaIn, saved } from './taking.ts';
import { Texts } from './texts.ts';

/** None when it can matter to others. Then nothing is another one yet. */
export function* takingFew(around: Around, found: Differences, names: Names): Steps<string | undefined> {
  const { db, root, installed } = around;
  const isKnown = note(db, 'installed') === hashOfInstalled(installed);
  const some = isKnown ? someIn(db, found, names) : undefined;
  if (!some) return undefined;
  if (some.ids.length === 0) return versionOf(db);
  const texts = new Texts(root, db, some.before, { files: inOrder(some.files), shut: new Map() });
  const media = mediaIn(around);
  const { records, shared } = making(around, { texts, media, before: sourcesIn(db, some.ids) });
  const outlined = outline(texts);
  if (note(db, 'shared') !== shared || outlined.problems.length > 0) return undefined;
  yield* records.takeSome(outlined, shared);
  return saved(db, records, { texts, media }, false);
}
