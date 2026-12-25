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
import { isBehind, OLDEST, whyTooOld } from './version.ts';
import { inWords, NotSaved, settle, writeAll } from './write.ts';

/** Saves what `work` adds to the change, or nothing when it refuses. */
export const change = <Of>(root: string, work: (change: Change) => Of): Of =>
  inWords(root, () =>
    locked(root, () => {
      const says = () => readFileSync(join(root, PROJECT), 'utf8');
      const why = whyTooOld(says);
      if (why !== undefined) throw new NotSaved(why);
      settle(root);
      const all = new Change(root);
      const result = work(all);
      if (isBehind(says) && all.writes.length > 0) all.edit(project, PROJECT, (now) => ({ ...now, glop: OLDEST }));
      writeAll(root, all.copies, all.writes);
      return result;
    }),
  );
