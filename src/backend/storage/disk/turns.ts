/** Who may change a project now, and what they can do with it. */
import { BRIEFLY } from '#backend/files/lock.ts';
import type { Line, Turn } from '#backend/files/turn.ts';
import { inWords, worded } from '#backend/files/write.ts';
import { changesOf, Lock, locked } from './lock.ts';
import { isUnfinished, settle, writeAll } from './write-all.ts';

const turnWith = (root: string, lock: Lock): Turn => ({
  changes: lock.changes,
  settle: () => Promise.try(inWords, root, () => settle(root)),
  save: (copies, writes) =>
    writeAll(root, copies, writes).catch((error: unknown) => {
      throw worded(root, error);
    }),
  letGo: (isChanged) =>
    Promise.try(() => {
      lock.letGo(isChanged);
    }),
});

/** Lets whoever waits for a project have it before those who come later. */
export class InLine implements Line {
  readonly #root: string;
  #next: Lock | undefined;

  constructor(root: string) {
    this.#root = root;
  }

  take = (): Promise<Turn> =>
    Promise.try(inWords, this.#root, () => {
      this.#next ??= new Lock(this.#root, 0, 'next');
      const lock = new Lock(this.#root, 0);
      this.#leave();
      return turnWith(this.#root, lock);
    });

  leave = (): Promise<void> =>
    Promise.try(() => {
      this.#leave();
    });

  #leave(): void {
    this.#next?.letGo(false);
    this.#next = undefined;
  }
}

/**
 * Undoes what a program left halfway when it was stopped, so that nobody ever sees half of a change. While another program is
 * in the middle of one, the project is busy.
 */
export function settleFirst(root: string): void {
  if (isUnfinished(root)) locked(root, () => inWords(root, () => settle(root)), BRIEFLY);
}

/** How often a Glopper has changed the project, none of it halfway. */
export function settledChanges(root: string): number {
  settleFirst(root);
  return changesOf(root);
}
