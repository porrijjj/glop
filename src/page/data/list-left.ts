/** Where somebody left a list, so each of its views comes back there while it has the same filters, search and order. */
import { useLayoutEffect, useMemo } from 'react';
import type { Asked, Found } from './lines.ts';
import { memory, type Held } from './memory.ts';

/** The same for all that have the same lines in the same order, but for what is folded or kept and what has changed since. */
export const orderOf = (asked: Asked): string => JSON.stringify({ ...asked, folds: null, keep: null });

/** Where each column of a view was left. The only one of a list has no name. */
type Lefts = Held<typeof memory.row>['columns'];
export type Left = NonNullable<Lefts[string]>;

const viewIn = (place: string, { view }: Asked) => `${place}/${view ?? ''}`;

/** Nothing in another order. */
export function leftIn(place: string, asked: Asked): Lefts {
  const was = memory.row.recall(asked.project, viewIn(place, asked));
  return was?.order === orderOf(asked) ? was.columns : {};
}

/** What a list remembers of how it was left. `asked` is what it shows, or what it waits for while it shows nothing. */
export function useLeftAt(place: string, asked: Asked) {
  const { project } = asked;
  const here = viewIn(place, asked);
  const order = orderOf(asked);
  useLayoutEffect(() => {
    const was = memory.row.recall(project, here);
    // Also of a column that isn't drawn, or of a list with nothing in it now, so the order before starts at the top again
    if (was && was.order !== order) memory.row.forget(project, here);
  }, [project, here, order]);
  return useMemo(
    () => ({
      row: {
        recall: (from: Found, column = '') => leftIn(place, from.asked)[column],
        /** Nothing, when it was left at its top. */
        remember: (from: Found, column = '', left?: Left) => {
          const columns = { ...leftIn(place, from.asked), [column]: left };
          memory.row.remember(project, viewIn(place, from.asked), { order: orderOf(from.asked), columns });
        },
      },
      heights: {
        recall: (column = '') => memory.heights.recall(project, here + column),
        remember: (all: Held<typeof memory.heights>, column = '') =>
          memory.heights.remember(project, here + column, all),
      },
    }),
    [project, place, here],
  );
}
