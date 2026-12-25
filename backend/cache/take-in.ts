/** Takes in what changed in the files of a project since the last time. */
import { readShared } from '#backend/files/read.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { hashOf } from './content.ts';
import type { Database } from './database.ts';
import { told } from './made/unreadable.ts';
import { Media } from './media.ts';
import { newVersion, note, setNote, versionOf } from './notes.ts';
import { Records, type Source, sourcesIn } from './records.ts';
import { setupOf } from './setup.ts';
import { isShared, Texts } from './texts.ts';

/** `installed` are the areas there are on this computer. Gives the version of what is there now. */
export function takeIn(db: Database, root: string, installed: readonly Area[]): string {
  return db.change(() => {
    const texts = new Texts(root, db);
    texts.refuseTooNew();
    const media = new Media(root, db);
    const before = sourcesIn(db);
    const areas = hashOf(JSON.stringify(installed));
    const isNew = note(db, 'areas') !== areas;
    const isOld = ({ mark, listed }: Source) => mark === '' || listed.some(media.isChanged);
    if (!isNew && texts.changed.size === 0 && ![...before.values()].some(isOld)) return versionOf(db);

    const { value, problems } = readShared(texts);
    const setup = setupOf(value, installed);
    const records = new Records(db, { texts, media, setup }, before);
    const isOther = isNew || [...texts.changed].some(isShared);
    if (isOther) records.shared();
    const wrong = records.take(hashOf(`${areas}\n${texts.markOf([...texts.places.keys()].filter(isShared))}`));
    const changed = records.finish();
    texts.save();
    const isNews = media.save(db);
    setNote(db, 'areas', areas);
    const notices = JSON.stringify([...told(problems), ...setup.notices, ...wrong]);
    // A file that can't be read is opened each time, and mostly still says the same
    if (isOther || isNews || changed.size > 0 || note(db, 'notices') !== notices) newVersion(db, changed);
    setNote(db, 'notices', notices);
    return versionOf(db);
  });
}
