/** Makes sure that nobody sees half of a change. */
import { BRIEFLY, changesOf, locked } from './lock.ts';
import { inWords, isUnfinished, settle } from './write.ts';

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
