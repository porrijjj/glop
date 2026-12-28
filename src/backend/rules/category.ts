import { definitions } from './definitions.ts';

/** What a status counts as, whatever it is called: To do, In progress, Done or Canceled. */
export type Category = 'to-do' | 'in-progress' | 'done' | 'canceled';

const own = definitions.properties.find(({ id }) => id === 'status-category');
/** Its choices, each with the look that every status of it has. */
export const categories = typeof own?.choices === 'object' ? own.choices : [];

const open = new Set((own?.groups ?? []).filter((group) => group.id === 'open').flatMap((group) => group.choices));

/** Whether nothing is left to do, because it is done or nobody will do it. */
export const isOver = (category: Category): boolean => !open.has(category);

/**
 * What all the work under a record says together: that none of it has started, that all of it is over, or else that it is in
 * progress. Canceled work only counts where there is no other. None without work.
 */
export function categoryOfAll(work: readonly Category[]): Exclude<Category, 'canceled'> | undefined {
  if (work.length === 0) return undefined;
  const counted = work.filter((one) => one !== 'canceled');
  if (counted.every(isOver)) return 'done';
  return counted.every((one) => one === 'to-do') ? 'to-do' : 'in-progress';
}
