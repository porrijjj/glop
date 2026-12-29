/** Takes in everything that is another one than before, whatever it is. */
import { type Look, outline } from '#backend/files/look.ts';
import type { Steps } from './database.ts';
import type { Seen } from './from.ts';
import { told } from './made/unreadable.ts';
import { forgetUnlisted } from './media.ts';
import { isEmpty, note, setNote, versionOf } from './notes.ts';
import { type Source, sourcesIn } from './records.ts';
import { type Around, hashOfInstalled, making, mediaIn, saved } from './taking.ts';
import { compared, marksIn, Texts } from './texts.ts';

/** None when `files` are from before what somebody took in since, and something would be another one with them. */
export function* takingAll(
  around: Around,
  files: Look,
  isOlder: boolean,
  events?: Seen['events'],
): Steps<string | undefined> {
  const { db, root, installed } = around;
  if (events) yield* compared(db, root, events);
  const texts = new Texts(root, db, marksIn(db), files, around.read);
  if (isOlder && texts.changed.size > 0) return undefined;
  texts.refuseOther();
  const before = sourcesIn(db);
  const media = mediaIn(around);
  const known = hashOfInstalled(installed);
  const isNew = note(db, 'installed') !== known;
  const isOld = ({ mark, listed }: Source) => mark === '' || listed.some(media.isChanged);
  const shut = JSON.stringify([...texts.shut]);
  const isOtherShut = note(db, 'shut') !== shut;
  if (!isNew && !isOtherShut && texts.changed.size === 0 && ![...before.values()].some(isOld)) return versionOf(db);
  if (isOlder) return undefined;

  const { records, shared, problems, notices: ofSetup } = making(around, { texts, media, before });
  const isOther = note(db, 'shared') !== shared;
  if (isOther) records.users();
  const wrong = yield* records.take(outline(texts), shared);
  const between = JSON.stringify(wrong);
  const notices = JSON.stringify([...told(problems), ...ofSetup, ...wrong]);
  const isOtherNotice = note(db, 'notices') !== notices;
  setNote(db, 'installed', known);
  setNote(db, 'shared', shared);
  setNote(db, 'shut', shut);
  setNote(db, 'between', between);
  setNote(db, 'notices', notices);
  if (isEmpty(db)) forgetUnlisted(db);
  return yield* saved(db, records, { texts, media }, isOther || isOtherShut || isOtherNotice);
}
