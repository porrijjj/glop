/** Where a row stands in a view that has records under each other. */
import type { Found } from '#page/data/lines.ts';
import type { OnFold } from './folds.ts';
import type { Side } from './lines.tsx';
import { isSplit } from './rows.ts';

type Standing = Pick<Side['group'], 'depth'>;

/** How far in it is, and its arrow. Nothing has room for one where nothing ever stands under another. */
export function standingOf(
  { groups, nests }: Found,
  group: Standing,
  line: NonNullable<Side['lines'][number]>,
  onFold: OnFold,
) {
  const { key, open, children } = line;
  const fold = children > 0 ? { open, onFold: onFold(key) } : null;
  return { depth: line.depth + (isSplit(groups) ? group.depth + 1 : 0), ...(nests && { fold }) };
}
