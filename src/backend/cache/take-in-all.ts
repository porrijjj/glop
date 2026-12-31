/** Takes in everything that is another one than before, whatever it is. */
import { type Look, type Mark, outline } from '#backend/files/look.ts';
import type { Steps } from './database.ts';
import { told } from './made/unreadable.ts';
import { forgetUnlisted, needListed } from './media.ts';
import { isEmpty, note, setNote, versionOf } from './notes.ts';
import { type Source, sourcesIn } from './records.ts';
import type { Around } from './how.ts';
import { hashOfInstalled, making, mediaIn, saved } from './taking.ts';
import { Texts } from './texts.ts';

/** `known` are the files there were, and `files` those there are now. Gives the version with them. */
export function* takingAll(around: Around, known: ReadonlyMap<string, Mark>, files: Look): Steps<string> {
  const { db, installed, fetched } = around;
  needListed(db, around.contents); // before any text, since a first look forgets those that it used
  const texts = new Texts(db, known, files, fetched);
  texts.refuseOther();
  const before = sourcesIn(db);
  const media = mediaIn(around);
  const hash = hashOfInstalled(installed);
  const isNew = note(db, 'installed') !== hash;
  const isOld = ({ mark, listed }: Source) => mark === '' || listed.some(media.isChanged);
  const shut = JSON.stringify([...texts.shut]);
  const isOtherShut = note(db, 'shut') !== shut;
  if (!isNew && !isOtherShut && texts.changed.size === 0 && ![...before.values()].some(isOld)) return versionOf(db);

  const {
    records,
    shared,
    problems,
    notices: ofSetup,
  } = making(around, { texts, media, outlined: outline(texts), before });
  const isOther = note(db, 'shared') !== shared;
  if (isOther) records.users();
  const wrong = yield* records.take(shared);
  const between = JSON.stringify(wrong);
  const notices = JSON.stringify([...told(problems), ...ofSetup, ...wrong]);
  const isOtherNotice = note(db, 'notices') !== notices;
  setNote(db, 'installed', hash);
  setNote(db, 'shared', shared);
  setNote(db, 'shut', shut);
  setNote(db, 'between', between);
  setNote(db, 'notices', notices);
  if (isEmpty(db)) forgetUnlisted(db);
  return yield* saved(db, records, { texts, media }, isOther || isOtherShut || isOtherNotice);
}
