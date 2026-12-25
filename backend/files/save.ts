/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Change } from './change.ts';
import { project } from './formats.ts';
import { locked } from './lock.ts';
import { PROJECT } from './places.ts';
import { read, Unreadable } from './json.ts';
import { isBehind, OLDEST, whyTooOld } from './version.ts';
import { inWords, NotSaved, settle, writeAll } from './write.ts';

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
 * Saves what `work` adds to the change, or nothing when it refuses. It also gets how often a glop was done with changing the
 * project before. None when one was stopped halfway, since nobody counted what that did.
 */
export const change = <Of>(root: string, work: (change: Change, changes: number | undefined) => Of): Of =>
  inWords(root, () =>
    locked(root, (changes) => {
      const says = () => readFileSync(join(root, PROJECT), 'utf8');
      const why = whyTooOld(says);
      if (why !== undefined) throw new NotSaved(why);
      const isSettled = settle(root);
      refuseUnknown(says);
      const all = new Change(root);
      const result = work(all, isSettled ? undefined : changes);
      if (isBehind(says) && all.writes.length > 0) all.edit(project, PROJECT, (now) => ({ ...now, glop: OLDEST }));
      writeAll(root, all.copies, all.writes);
      return result;
    }),
  );
