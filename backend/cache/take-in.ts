/** Takes in what changed in the files of a project since the last time. */
import { readShared } from '#backend/files/read.ts';
import { hashOf } from './content.ts';
import type { Database } from './database.ts';
import type { Installed, Seen } from './from.ts';
import { told } from './made/unreadable.ts';
import { Media } from './media.ts';
import { newVersion, note, setNote, versionOf } from './notes.ts';
import { Records, type Source, sourcesIn } from './records.ts';
import { setupOf } from './setup.ts';
import { isShared, Texts } from './texts.ts';

/**
 * Gives the version of what is there now. None when somebody took in something since the files were seen, so that nothing
 * newer is ever taken out again.
 */
export const takeIn = (db: Database, root: string, installed: Installed, seen?: Seen): string | undefined =>
  db.change(() => (seen && versionOf(db) !== seen.since ? undefined : allOf(db, root, installed, seen)));

function allOf(db: Database, root: string, installed: Installed, seen: Seen | undefined): string {
  const texts = new Texts(root, db, seen?.files);
  texts.refuseTooNew();
  const media = new Media(root, db);
  const before = sourcesIn(db);
  const known = hashOf(JSON.stringify(installed));
  const isNew = note(db, 'installed') !== known;
  const isOld = ({ mark, listed }: Source) => mark === '' || listed.some(media.isChanged);
  if (!isNew && texts.changed.size === 0 && ![...before.values()].some(isOld)) return versionOf(db);

  const { value, problems } = readShared(texts);
  const setup = setupOf(value, installed.areas);
  const records = new Records(db, { texts, media, setup, types: installed.types }, before);
  const isOther = isNew || [...texts.changed].some(isShared);
  if (isOther) records.shared();
  const wrong = records.take(hashOf(`${known}\n${texts.markOf([...texts.places.keys()].filter(isShared))}`));
  const changed = records.finish();
  texts.save();
  const isNews = media.save(db) || texts.isNews();
  setNote(db, 'installed', known);
  const notices = JSON.stringify([...told(problems), ...setup.notices, ...wrong]);
  if (isOther || isNews || changed.size > 0 || note(db, 'notices') !== notices) newVersion(db, changed);
  setNote(db, 'notices', notices);
  return versionOf(db);
}
