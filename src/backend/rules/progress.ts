/** How far a step is. Somebody sets its status, and nothing else ever does. */
import { type Difference, isSame } from './given.ts';

/** What somebody can set. */
export const STATUSES = ['to do', 'in progress', 'in review', 'needs changes', 'done'] as const;
export type StatusOfStep = (typeof STATUSES)[number];
/** What a stage without a review has of them. */
export const WITHOUT_REVIEW: readonly StatusOfStep[] = ['to do', 'in progress', 'done'];

/** How far a step, a part or a stage is. types.json has their names and order under `workflow_progress`. */
export type WorkflowProgress = StatusOfStep | 'waiting' | 'changed';

export interface Standing {
  /** The last one that somebody set. */
  readonly status: StatusOfStep;
  /** Whether its stage needs a review. */
  readonly hasReview: boolean;
  /** Whether the ones before it are all done. */
  readonly isWaiting: boolean;
  /** Whether what was saved with it shows that nobody could have set it, such as a review by whoever had made the files. */
  readonly isWrong: boolean;
  /** What is different since it was done. */
  readonly since: Difference;
}

export function progressOf({ status, hasReview, isWaiting, isWrong, since }: Standing): WorkflowProgress {
  if (isWaiting) return 'waiting';
  // Its stage could have needed a review before
  if (!hasReview) return WITHOUT_REVIEW.includes(status) ? status : 'in progress';
  if (status !== 'done') return status;
  // Nobody can set this here, but Git or an editor can bring it in
  if (isWrong) return 'in review';
  return isSame(since) ? 'done' : 'changed';
}
