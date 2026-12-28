/** Takes in what changed in the files of a project since the last time. */
import { inOrder, look, type Look, outline } from '#backend/files/look.ts';
import { type Differences, knownAt, lookSome, type Names } from '#backend/files/look-some.ts';
import * as places from '#backend/files/places.ts';
import { readShared, type Shared } from '#backend/files/read.ts';
import { hashOf } from './content.ts';
import type { Contents } from './contents.ts';
import { atOnce, type Database, type Steps } from './database.ts';
import { type Installed, type Seen, typesFor } from './from.ts';
import { told } from './made/unreadable.ts';
import { isAnyBroughtChanged, Media } from './media.ts';
import { newVersion, note, setNote, versionOf } from './notes.ts';
import { Records, type Source, sourcesIn } from './records.ts';
import { setupOf } from './setup.ts';
import { knownIn, someIn } from './some.ts';
import { compare, compared, marksIn, Texts } from './texts.ts';

/** The same as long as the `Setup` that comes of it is, given the same extensions on this computer. */
const markOf = ({ project, statuses, properties, users, tags, lost }: Shared): string =>
  hashOf(JSON.stringify([project?.extensions, statuses, properties, [...users], [...tags], lost]));

/**
 * Gives the version of what is there now. None when somebody took in something since the files were seen, so that nothing
 * newer is ever taken out again. When that is all that was seen, there is nothing left to do.
 */
export const takingIn = (db: Database, root: string, installed: Installed, seen?: Seen): Steps<string | undefined> =>
  db.changing(function* newer() {
    const isOlder = seen !== undefined && versionOf(db) !== seen.since;
    if (isOlder && seen.events) return undefined;
    if (seen?.names) doubt(db, root, seen.names);
    const files = seen ? withNewer(root, seen) : look(root);
    return files && (yield* allOf({ db, root, installed, contents: seen?.contents }, files, isOlder, seen?.events));
  });
export const takeIn = (...from: Parameters<typeof takingIn>): string | undefined => atOnce(takingIn(...from));

/** An event never changes by itself, so one that somebody named was corrected, or Git is done with it now. */
function doubt(db: Database, root: string, names: Names): void {
  for (const place of names.keys()) if (places.isEvent(place)) compare(db, root, place);
}

/** What somebody saw, with these files as they are now. */
function withThese({ files, shut }: Look, these: Differences): Look {
  const now = new Map(files);
  for (const [place, mark] of these)
    if (mark) now.set(place, mark);
    else now.delete(place);
  return { files: inOrder(now), shut };
}

/** None when somebody has to look at all of it again. */
function withNewer(root: string, { names = new Map(), files, shut }: Seen): Look | undefined {
  if (names.size === 0) return { files, shut };
  const these = lookSome(root, names, (folders) => knownAt(files.keys(), folders));
  return these && withThese({ files, shut }, these);
}

const hashOfInstalled = (installed: Installed): string => hashOf(JSON.stringify(installed));

/** Whether there is something new to take in outside of the project. */
export const isOtherInstalled = (db: Database, root: string, installed: Installed): boolean =>
  note(db, 'installed') !== hashOfInstalled(installed) || isAnyBroughtChanged(db, root, installed);

interface Around {
  readonly db: Database;
  readonly root: string;
  readonly installed: Installed;
  readonly contents: Contents | undefined;
}

/** What was taken in: only the records that something changed in, or everything, which takes longer in a large project. */
export interface Taken {
  readonly before: string;
  readonly version: string;
  readonly isAll: boolean;
}

/**
 * Takes in what changed at these places, as it is now. When that can matter to more than the records there, it takes in
 * everything. None when only a look at all files can tell what changed. That always has to come after a while, since nobody
 * ever hears of every change.
 */
export const takeSome = (db: Database, root: string, installed: Installed, names: Names, contents?: Contents) =>
  db.change((): Taken | undefined => {
    const around = { db, root, installed, contents };
    const before = versionOf(db);
    doubt(db, root, names);
    const found = lookSome(root, names, (folders) => knownIn(db, folders));
    if (!found || note(db, 'shut') !== '[]') return undefined;
    const some = atOnce(someOf(around, found, names));
    if (some !== undefined) return { before, version: some, isAll: false };
    const all = atOnce(allOf(around, withThese({ files: marksIn(db), shut: new Map() }, found), false));
    return { before, version: all ?? before, isAll: true };
  });

/** None when it can matter to others. Then nothing is another one yet. */
function* someOf(
  { db, root, installed, contents }: Around,
  found: Differences,
  names: Names,
): Steps<string | undefined> {
  const known = hashOfInstalled(installed);
  const some = note(db, 'installed') === known ? someIn(db, found, names) : undefined;
  if (!some) return undefined;
  if (some.ids.length === 0) return versionOf(db);
  const texts = new Texts(root, db, some.before, { files: inOrder(some.files), shut: new Map() });
  const { value } = readShared(texts);
  const shared = `${known} ${markOf(value)}`;
  const outlined = outline(texts);
  if (note(db, 'shared') !== shared || outlined.problems.length > 0) return undefined;
  const setup = setupOf(value, installed);
  const media = new Media(root, installed, db, contents);
  const from = { texts, media, setup, types: typesFor(installed, setup) };
  const records = new Records(db, from, sourcesIn(db, some.ids));
  yield* records.takeSome(outlined, shared);
  return saved(db, records, from, false);
}

/** Saves what was found out about the files, once all records are taken in. */
function saved(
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

function* allOf(
  { db, root, installed, contents }: Around,
  files: Look,
  isOlder: boolean,
  events?: Seen['events'],
): Steps<string | undefined> {
  if (events) yield* compared(db, root, events);
  const texts = new Texts(root, db, marksIn(db), files);
  if (isOlder && texts.changed.size > 0) return undefined;
  texts.refuseOther();
  const media = new Media(root, installed, db, contents);
  const before = sourcesIn(db);
  const known = hashOfInstalled(installed);
  const isNew = note(db, 'installed') !== known;
  const isOld = ({ mark, listed }: Source) => mark === '' || listed.some(media.isChanged);
  const shut = JSON.stringify([...texts.shut]);
  const isOtherShut = note(db, 'shut') !== shut;
  if (!isNew && !isOtherShut && texts.changed.size === 0 && ![...before.values()].some(isOld)) return versionOf(db);
  if (isOlder) return undefined;

  const { value, problems } = readShared(texts);
  const setup = setupOf(value, installed);
  const from = { texts, media, setup, types: typesFor(installed, setup) };
  const records = new Records(db, from, before);
  const shared = `${known} ${markOf(value)}`;
  const isOther = note(db, 'shared') !== shared;
  if (isOther) records.users();
  const wrong = yield* records.take(outline(texts), shared);
  const between = JSON.stringify(wrong);
  const notices = JSON.stringify([...told(problems), ...setup.notices, ...wrong]);
  const isOtherNotice = note(db, 'notices') !== notices;
  setNote(db, 'installed', known);
  setNote(db, 'shared', shared);
  setNote(db, 'shut', shut);
  setNote(db, 'between', between);
  setNote(db, 'notices', notices);
  return saved(db, records, from, isOther || isOtherShut || isOtherNotice);
}
