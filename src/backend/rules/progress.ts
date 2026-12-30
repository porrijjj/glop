/** How far a step is. Somebody sets its status, and nothing else ever does. */
import { type Difference, isSame } from './given.ts';

/** What somebody can set. */
export const STATUSES = ['to do', 'in progress', 'in review', 'needs changes', 'done'] as const;
export type StatusOfStep = (typeof STATUSES)[number];
/**
 * The way out of everything that can be wrong with what a step has, since its files can't change while it is In review. So
 * somebody can set these also while nobody knows where it stands.
 */
export const ALWAYS: readonly StatusOfStep[] = ['to do', 'in progress'];
/** What a stage without a review has of them. */
export const WITHOUT_REVIEW: readonly StatusOfStep[] = ['to do', 'in progress', 'done'];

/** How far a step, a part or a stage is. types.json has their names and order under `workflow_progress`. */
export type WorkflowProgress = StatusOfStep | 'waiting' | 'changed';

/** What a step needs next: that somebody goes on with it, or reviews it. */
export type Turn = 'make' | 'review';

interface HowFar {
  readonly workflowProgress: WorkflowProgress;
  /** Whether it has the files that were last set to In review. */
  readonly isLocked: boolean;
}

/**
 * None while it waits, and once nothing is left to do. Whoever reviews can also say that it is still right after an earlier step
 * changed, but nobody can review other files before somebody sets it to In review with them.
 */
export function turnOf({ workflowProgress, isLocked }: HowFar): Turn | undefined {
  if (workflowProgress === 'waiting' || workflowProgress === 'done') return undefined;
  return isLocked && ['in review', 'changed'].includes(workflowProgress) ? 'review' : 'make';
}

export interface Standing {
  /** The last one that somebody set. */
  readonly status: StatusOfStep;
  /** Whether its stage needs a review. */
  readonly hasReview: boolean;
  /** Whether it only has files of other work, with none of its own. */
  readonly onlyUses: boolean;
  /** Whether the ones before it are all done. */
  readonly isWaiting: boolean;
  /** Whether what was saved with it shows that nobody could have set it, such as a review by whoever had made the files. */
  readonly isWrong: boolean;
  /** What is different since it was done. */
  readonly since: Difference;
}

export function progressOf({ status, hasReview, onlyUses, isWaiting, isWrong, since }: Standing): WorkflowProgress {
  if (isWaiting) return 'waiting';
  // Its files were reviewed where they are from
  if (onlyUses) return 'done';
  // Its stage could have needed a review before
  if (!hasReview) return WITHOUT_REVIEW.includes(status) ? status : 'in progress';
  if (status !== 'done') return status;
  // Nobody can set this here, but Git or an editor can bring it in
  if (isWrong) return 'in review';
  return isSame(since) ? 'done' : 'changed';
}
