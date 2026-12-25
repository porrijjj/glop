/**
 * Changes the saved files of a project. Everything is looked up, chosen and saved while no other program can change it.
 *
 * All of a change is collected first and saved at the end.
 */
import { Change } from './change.ts';
import { locked } from './lock.ts';

/** Saves what `work` adds to the change, or nothing when it refuses. */
export const change = <Of>(root: string, work: (change: Change) => Of): Of =>
  locked(root, () => {
    const all = new Change(root);
    const result = work(all);
    all.save();
    return result;
  });
