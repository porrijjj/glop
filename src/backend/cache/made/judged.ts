/** Goes through the rules for work with its files as they are now. */
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { CurrentStaged } from '#backend/files/current.ts';
import { fileProblems } from '#backend/rules/disk.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { type StagedStatus, stagedStatus } from '#backend/rules/staged.ts';
import { typeWith } from '#backend/rules/staged-type.ts';
import { workflowOf, wrongStatuses } from '#backend/rules/steps.ts';
import { problemsInUsed } from '#backend/rules/uses.ts';
import { neverHad } from './had.ts';
import { lostProblems, type OnDisk } from './on-disk.ts';

export interface Judged {
  /** What of the setup it goes by. */
  readonly setup: Pick<Setup, 'users' | 'properties' | 'extensionOf'>;
  /** None while the work breaks a rule. */
  readonly now: { readonly steps: ReturnType<typeof workflowOf>; readonly whole: StagedStatus } | undefined;
}

interface Its extends Pick<CurrentStaged, 'ever'> {
  /** None while nobody knows where its files are. */
  readonly found: OnDisk | undefined;
  readonly shut: Parameters<typeof lostProblems>[1];
  readonly others: Parameters<typeof neverHad>[1];
}

export function judged(
  work: CurrentStaged['work'],
  { setup, ...here }: ExtensionHere & Pick<Judged, 'setup'>,
  { found, shut, ever, others }: Its,
): Pick<Judged, 'now'> & Pick<Invalid, 'problems'> {
  try {
    const type = typeWith(here, work.type);
    const steps = workflowOf(type, work, setup.users, ever.paths);
    const whole = stagedStatus(type, work, steps);
    const lost = found ? fileProblems({ type, work }, steps, found) : lostProblems(work, shut);
    const wrong = [...problemsInUsed(work), ...wrongStatuses(steps), ...neverHad(work, others)];
    return { now: { steps, whole }, problems: [...wrong, ...lost] };
  } catch (error) {
    if (error instanceof Invalid) return { now: undefined, problems: error.problems };
    throw error;
  }
}
