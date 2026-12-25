/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Change } from './change.ts';
import type { Fingerprints } from './fingerprints.ts';
import { project } from './formats.ts';
import { BRIEFLY, locked } from './lock.ts';
import { PROJECT } from './places.ts';
import { read, Unreadable } from './json.ts';
import { isBehind, OLDEST, whyTooOld } from './version.ts';
import { inWords, isUnfinished, NotSaved, settle, writeAll } from './write.ts';

/** Refuses while nobody can say which glop the project needs. */
function refuseUnknown(says: () => string): void {
  try {
    read(project, says(), () => {});
  } catch (error) {
    if (!(error instanceof Unreadable) && !(error instanceof Error && 'code' in error)) throw error;
    const reason = error instanceof Unreadable ? error.message.replaceAll('\n', ', ') : 'it is missing';
    throw new NotSaved(`Nothing was saved, because of ${PROJECT}: ${reason}`);
  }
}

/**
 * Undoes what a program left halfway when it was stopped, so that nobody ever sees half of a change. While another program is
 * in the middle of one, the project is busy.
 */
export function settleFirst(root: string): void {
  if (isUnfinished(root)) locked(root, () => inWords(root, () => settle(root)), BRIEFLY);
}

/** For whoever goes on with something else while it waits, and then tries again. */
interface Aside {
  /** Those that only `read` reads. */
  readonly fingerprints?: Fingerprints;
  /** For how long everything may stand still while another program changes the project. */
  readonly patience?: number;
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
 * Saves what `work` adds to the change, or nothing when it refuses. It also gets how often a glop was done with changing the
 * project before. None when one was stopped halfway, since nobody counted what that did.
 */
export const change = <Of>(
  root: string,
  work: (change: Change, changes: number | undefined) => Of,
  { fingerprints, patience }: Aside = {},
): Of =>
  inWords(root, () =>
    locked(
      root,
      (changes) => {
        const says = () => readFileSync(join(root, PROJECT), 'utf8');
        const why = whyTooOld(says);
        if (why !== undefined) throw new NotSaved(why);
        const isSettled = settle(root);
        refuseUnknown(says);
        const all = new Change(root, fingerprints?.of);
        const result = known(fingerprints, () => work(all, isSettled ? undefined : changes));
        if (isBehind(says) && all.writes.length > 0) all.edit(project, PROJECT, (now) => ({ ...now, glop: OLDEST }));
        writeAll(root, all.copies, all.writes);
        return result;
      },
      patience,
    ),
  );
