/** Where an asset can stand. The project says it for its tasks, and everything else about a status is the same for both. */
import type { AssetStatus } from './asset.ts';
import type { Category } from './category.ts';
import { definitions } from './definitions.ts';
import type { Asset } from './shapes.ts';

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
  definitions.calculated
    .filter((property) => property.how === 'status-category')
    .flatMap((property) => property.choices ?? [])
    .map(({ id, tone, hollow }) => [id, { ...(tone && { tone }), ...(hollow && { hollow }) }]),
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
/** Those of assets. Their steps have a list of their own. */
export const OF_ASSETS: readonly Status[] = [
  statusLike('needs changes', 'Needs changes', 'in-progress', WRONG),
  statusLike('in review', 'In review', 'in-progress', { hollow: true }),
  statusLike('in progress', 'In progress', 'in-progress'),
  statusLike('to do', 'To do', 'to-do'),
  statusLike('done', 'Done', 'done'),
  CANCELED,
  INVALID,
];

/** What a step counts as, which is what the status counts as that its asset then has. One that waits is still to do. */
export function categoryOfStep(workflow: string): Category {
  const status = definitions.workflow.find(({ id }) => id === workflow)?.asset;
  return OF_ASSETS.find(({ id }) => id === status)?.category ?? 'to-do';
}

/** The status of an asset. Once somebody canceled it, nothing else about it matters. */
export const statusOfAsset = ({ canceled }: Pick<Asset, 'canceled'>, whole: AssetStatus | undefined): Status =>
  canceled ? CANCELED : (OF_ASSETS.find(({ id }) => id === whole?.status) ?? INVALID);
