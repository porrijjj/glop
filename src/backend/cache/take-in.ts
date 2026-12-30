/** Takes in what changed in the files of a project since the last time. */
import { lookAtOnce, withNewer } from '#backend/storage/disk/at-once.ts';
import { type Differences, knownAt, type Names, withThese } from '#backend/files/names.ts';
import { atOnce, type Database, type Steps } from './database.ts';
import type { Installed, Seen } from './from.ts';
import { note, versionOf } from './notes.ts';
import { seenAt } from './in-folders.ts';
import { takingAll } from './take-in-all.ts';
import { takingFew } from './take-in-few.ts';
import type { Around } from './taking.ts';
import { doubt, marksIn } from './texts.ts';

/** What somebody read, but not where something changed since then. */
function readBefore({ texts, names }: Seen): Map<string, string> {
  const read = new Map(texts);
  if (names) for (const place of knownAt(read.keys(), new Set(names.keys()))) read.delete(place);
  return read;
}

/**
 * Gives the version of what is there now. None when somebody took in something since the files were seen, so that nothing
 * newer is ever taken out again. When that is all that was seen, there is nothing left to do.
 */
export const takingIn = (db: Database, root: string, installed: Installed, seen?: Seen): Steps<string | undefined> =>
  db.changing(function* newer() {
    const isOlder = seen !== undefined && versionOf(db) !== seen.since;
    if (seen?.names) doubt(db, root, seen.names.keys());
    const isTooOld = isOlder && seen.events !== undefined;
    const files = seen ? withNewer(root, seen, seen.names ?? new Map()) : lookAtOnce(root);
    const around = { db, root, installed, contents: seen?.contents, ...(seen?.texts && { read: readBefore(seen) }) };
    return isTooOld || !files ? undefined : yield* takingAll(around, files, isOlder, seen?.events);
  });
export const takeIn = (...from: Parameters<typeof takingIn>): string | undefined => atOnce(takingIn(...from));

/** Where somebody said that something changed, and the large files somebody has read by now. */
export type Named = Required<Pick<Seen, 'names'>> & Pick<Seen, 'contents'>;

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
export const takingSome = (
  db: Database,
  root: string,
  installed: Installed,
  { names, contents }: Named,
): Steps<Taken | undefined> =>
  db.changing(function* some() {
    const around = { db, root, installed, contents };
    const { all, found } = seenAt(db, root, names);
    doubt(db, root, all.keys());
    const isClear = note(db, 'shut') === '[]';
    return found && isClear ? yield* these(around, found, all) : undefined;
  });

function* these(around: Around, found: Differences, names: Names): Steps<Taken> {
  const { db } = around;
  const before = versionOf(db);
  const version = yield* takingFew(around, found, names);
  if (version !== undefined) return { before, version, isAll: false };
  const all = yield* takingAll(around, withThese({ files: marksIn(db), shut: new Map() }, found), false);
  return { before, version: all ?? before, isAll: true };
}
