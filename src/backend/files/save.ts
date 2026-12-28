/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Change } from './change.ts';
import { type Fingerprints, ofDownloaded } from './fingerprints.ts';
import { refuseOther, refuseUnknown } from './fits.ts';
import { aside, atOnce, type Flushing } from './flushed.ts';
import { Line } from './line.ts';
import { BRIEFLY, locked, PATIENCE } from './lock.ts';
import { PROJECT } from './places.ts';
import { flushingInWords, inWords, isOther, isUnfinished, settle, writeAll } from './write.ts';

/**
 * Undoes what a program left halfway when it was stopped, so that nobody ever sees half of a change. While another program is
 * in the middle of one, the project is busy.
 */
export function settleFirst(root: string): void {
  if (isUnfinished(root)) locked(root, () => inWords(root, () => settle(root)), BRIEFLY);
}

/** Nothing was saved yet, because the large files of the change have to be read first. */
export class Unread extends Error {
  override name = 'Unread';
}

/** What was decided without knowing what is in every file counts for nothing, also when it was to refuse. */
function known<Of>(fingerprints: Fingerprints | undefined, work: () => Of): Of {
  try {
    return work();
  } finally {
    // oxlint-disable-next-line no-unsafe-finally -- it is meant to take the place of whatever came out
    if (fingerprints?.isMissing === true) throw new Unread();
  }
}

/**
 * It also gets how often a Glopper was done with changing the project before. None when one was stopped halfway, since
 * nobody counted what that did.
 */
type Work<Of> = (change: Change, changes: number | undefined) => Of;

interface Options {
  /** Those that only `read` reads. */
  readonly fingerprints?: Fingerprints | undefined;
  /** What has to happen while nobody else can change the project, and before `work`. */
  readonly first?: ((changes: number | undefined) => Promise<unknown> | undefined) | undefined;
}

interface Turn {
  readonly line: Line;
  /** For how long it waits there each time. */
  readonly patience: number;
}

function* saving<Of>(
  root: string,
  work: Work<Of>,
  { line, patience, fingerprints, first }: Options & Turn,
): Flushing<Of> {
  const says = () => readFileSync(join(root, PROJECT), 'utf8');
  refuseOther(says); // before anything is written for the lock
  const lock = line.take(patience);
  let isChanged = true; // until it is known that nothing was
  try {
    refuseOther(says); // Git can have brought another one meanwhile
    const isSettled = settle(root);
    isChanged = isSettled;
    refuseUnknown(says);
    const changes = isSettled ? undefined : lock.changes;
    const wait = first?.(changes);
    if (wait) yield wait;
    const all = new Change(root, ofDownloaded(root, fingerprints?.of));
    const result = known(fingerprints, () => work(all, changes));
    if (all.copies.length + all.writes.length > 0) {
      isChanged = true;
      yield* writeAll(root, all.copies, all.writes);
      isChanged = isSettled || all.copies.length > 0 || all.writes.some(isOther);
    }
    return result;
  } finally {
    lock.letGo(isChanged);
  }
}

/** Saves what `work` adds to the change, or nothing when it refuses. */
export function change<Of>(root: string, work: Work<Of>, fingerprints?: Fingerprints): Of {
  const line = new Line(root);
  try {
    return atOnce(flushingInWords(root, saving(root, work, { line, patience: PATIENCE, fingerprints })));
  } finally {
    line.leave();
  }
}

/**
 * The same while everything else goes on. Nothing has changed before all of it is on the disk, and from then on there is no
 * stop, so nothing here ever sees half of it. While somebody else changes the project it is refused as busy, and whoever asked
 * can try again with the same place in line.
 */
export const changeAside = <Of>(root: string, work: Work<Of>, line: Line, options: Options = {}): Promise<Of> =>
  aside(flushingInWords(root, saving(root, work, { line, patience: 0, ...options })));
