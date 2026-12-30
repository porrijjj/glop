/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Change } from './change.ts';
import type { Fingerprints } from './fingerprints.ts';
import { refuseOther, refuseUnknown } from './fits.ts';
import { aside, type Flushing } from './flushed.ts';
import type { Line } from './line.ts';
import { PROJECT } from './places.ts';
import { type Stored, workedOut } from './worked-out.ts';
import { flushingInWords, isOther, settle, writeAll } from './write.ts';

/**
 * It also gets how often a Glopper was done with changing the project before. None when one was stopped halfway, since
 * nobody counted what that did.
 */
export type Work<Of> = (change: Change, changes: number | undefined) => Of;

export interface Options {
  /** Those that only `read` reads. */
  readonly fingerprints?: Fingerprints | undefined;
  /** What has to happen while nobody else can change the project, and before `work`. */
  readonly first?: ((changes: number | undefined) => Promise<unknown> | undefined) | undefined;
}

function* saving<Of>(stored: Stored, work: Work<Of>, line: Line, { fingerprints, first }: Options): Flushing<Of> {
  const { root } = stored;
  const says = () => readFileSync(join(root, PROJECT), 'utf8');
  refuseOther(says); // before anything is written for the lock
  const lock = line.take();
  let isChanged = true; // until it is known that nothing was
  try {
    refuseOther(says); // Git can have brought another one meanwhile
    const isSettled = settle(root);
    isChanged = isSettled;
    refuseUnknown(says);
    const changes = isSettled ? undefined : lock.changes;
    const wait = first?.(changes);
    if (wait) yield wait;
    const { all, gives } = yield* workedOut(stored, (one) => work(one, changes), fingerprints);
    if (all.copies.length + all.writes.length > 0) {
      isChanged = true;
      yield* writeAll(root, all.copies, all.writes);
      isChanged = isSettled || all.copies.length > 0 || all.writes.some(isOther);
    }
    return gives;
  } finally {
    lock.letGo(isChanged);
  }
}

/**
 * Saves what `work` adds to the change, or nothing when it refuses, while everything else goes on. Nothing has changed before
 * all of it is on the disk, and from then on there is no stop, so nothing here ever sees half of it. While somebody else
 * changes the project it is refused as busy, and whoever asked can try again with the same place in line.
 *
 * Whoever edits a file by hand meanwhile is only noticed when the change itself read that file. When it went by what the
 * cache knew of it, it is saved all the same, and that is meant to be so.
 */
export const change = <Of>(stored: Stored, work: Work<Of>, line: Line, options: Options = {}): Promise<Of> =>
  aside(flushingInWords(stored.root, saving(stored, work, line, options)));
