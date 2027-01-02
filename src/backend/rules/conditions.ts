/** Whether somebody can set a status. This is only asked then, so nothing that is set already ever changes because of it. */
import type { StatusOfStep, WorkflowProgress } from './progress.ts';
import { WITHOUT_REVIEW } from './progress.ts';

/** What keeps somebody from setting it. */
export type Obstacle =
  /** Its stage has no such status. */
  | 'has no review'
  /** Its files are of other work, which answers for them. */
  | 'only uses files'
  | 'is waiting'
  | 'has no files'
  | 'lacks files'
  /** One of them is in a folder that this computer doesn't have, so nobody here can look at it. */
  | 'is not here'
  | 'needs a choice'
  /** Nobody can go by a validation that it requires. */
  | 'has a mistake'
  /** Nobody set it to In review with the files it has now. */
  | 'is not in review'
  | 'has other files'
  | 'needs a note'
  | 'is their own work'
  /** Only people, or only agents, review this type. */
  | 'is not theirs to review'
  | 'needs results'
  | 'has failed'
  | 'is open';

export interface Setting {
  /** How far it is before. */
  readonly progress: WorkflowProgress;
  readonly hasReview: boolean;
  /** Whether it only has files of other work. */
  readonly onlyUses: boolean;
  readonly hasFiles: boolean;
  /** Whether one of them is gone. */
  readonly isLacking: boolean;
  /** Whether one of them is in a folder that this computer doesn't have. */
  readonly isAway: boolean;
  /** Whether it has the files that were last set to In review. */
  readonly isLocked: boolean;
  /** Whether its stage requires a value that the record doesn't have. */
  readonly isUnchosen: boolean;
  readonly hasNote: boolean;
  /** Whether whoever sets it made the files. */
  readonly isOwnWork: boolean;
  readonly mayReview: boolean;
  /** What the validations of today come to that are required. An open one that isn't only counts where the type says that it blocks. */
  readonly validations: {
    readonly isWrong: boolean;
    readonly isLacking: boolean;
    readonly isFailed: boolean;
    readonly isOpen: boolean;
  };
}

type Rows = readonly (readonly [what: Obstacle, isThere: boolean])[];
const those = (rows: Rows): Obstacle[] => rows.flatMap(([what, isThere]) => (isThere ? [what] : []));

const isWaiting = ({ progress }: Setting) => progress === 'waiting';
const isReviewable = ({ progress }: Setting) => progress === 'in review' || progress === 'changed';

/** What a reviewer needs, whatever they find. */
const reviewing = (at: Setting): Rows => [
  ['is waiting', isWaiting(at)],
  ['is not in review', !isWaiting(at) && !isReviewable(at)],
  ['is their own work', at.isOwnWork],
  ['is not theirs to review', !at.mayReview],
];

/** For each status it is everything at once, so nobody corrects one thing only to hear of the next. */
const NEEDS: Readonly<Record<StatusOfStep, (at: Setting) => Rows>> = {
  'to do': () => [],
  'in progress': (at) => [['is waiting', isWaiting(at)]],
  'in review': (at) => [
    ['is waiting', isWaiting(at)],
    ['has no files', !at.hasFiles],
    ['lacks files', at.isLacking],
    ['is not here', at.isAway],
    ['needs a choice', at.isUnchosen],
  ],
  'needs changes': (at) => [...reviewing(at), ['needs a note', !at.hasNote]],
  done: (at) => [
    ...reviewing(at),
    ['is not here', at.isAway],
    ['has other files', isReviewable(at) && !at.isLocked],
    ['needs a choice', at.isUnchosen],
    ['has a mistake', at.validations.isWrong],
    ['needs results', at.validations.isLacking],
    ['has failed', at.validations.isFailed],
    ['is open', at.validations.isOpen],
  ],
};

const doneByHand = (at: Setting): Rows => [
  ['is waiting', isWaiting(at)],
  ['lacks files', at.isLacking],
  ['is not here', at.isAway],
  ['needs a choice', at.isUnchosen],
  ['has a mistake', at.validations.isWrong],
];

export function obstaclesTo(to: StatusOfStep, at: Setting): Obstacle[] {
  if (at.onlyUses) return ['only uses files'];
  if (at.hasReview) return those(NEEDS[to](at));
  if (!WITHOUT_REVIEW.includes(to)) return ['has no review'];
  return those(to === 'done' ? doneByHand(at) : NEEDS[to](at));
}
