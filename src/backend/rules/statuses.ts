/** Where a record with stages can stand. The project says it for what somebody moves by hand, and everything else about a status is the same for both. */
import type { StagedStatus } from './staged.ts';
import { categories, type Category } from './category.ts';
import { definitions } from './definitions.ts';
import type { StagedWork } from './shapes.ts';

interface Look {
  readonly tone?: 'plain' | 'blue' | 'green' | 'red';
  readonly hollow?: boolean;
}
export interface Status extends Look {
  readonly id: string;
  readonly name: string;
  readonly category: Category;
  /** Nobody gives it to a record, so it is only there while a record has it. */
  readonly onlyUsed?: true;
}

const looks = new Map<string, Look>(
  categories.map(({ id, tone, hollow }) => [id, { ...(tone && { tone }), ...(hollow && { hollow }) }]),
);

/** Its color and its look come from what it counts as, unless it says something else. */
export const statusLike = (id: string, name: string, category: Category, own: Look = {}): Status => ({
  id,
  name,
  ...looks.get(category),
  ...own,
  category,
});

const WRONG = { tone: 'red' } as const;
/** While nobody can say where a record stands, because something about it is wrong. */
export const INVALID: Status = {
  ...statusLike('invalid', 'Invalid', 'in-progress', { ...WRONG, hollow: true }),
  onlyUsed: true,
};
const CANCELED = statusLike('canceled', 'Canceled', 'canceled');
/** Those of records. Their steps have a list of their own. */
export const OF_STAGED: readonly Status[] = [
  statusLike('needs changes', 'Needs changes', 'in-progress', WRONG),
  statusLike('in review', 'In review', 'in-progress', { hollow: true }),
  statusLike('in progress', 'In progress', 'in-progress'),
  statusLike('to do', 'To do', 'to-do'),
  statusLike('done', 'Done', 'done'),
  CANCELED,
  INVALID,
];

/** What a step counts as, which is what the status counts as that its record then has. One that waits is still to do. */
export function categoryOfStep(workflowProgress: string): Category {
  const status = definitions.workflow_progress.find(({ id }) => id === workflowProgress)?.status;
  return OF_STAGED.find(({ id }) => id === status)?.category ?? 'to-do';
}

/** The status of a record. Once somebody canceled it, nothing else about it matters. */
export const statusOfStaged = ({ canceled }: Pick<StagedWork, 'canceled'>, whole: StagedStatus | undefined): Status =>
  canceled ? CANCELED : (OF_STAGED.find(({ id }) => id === whole?.status) ?? INVALID);
