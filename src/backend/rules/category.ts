import { definitions } from './definitions.ts';

/** What a status counts as, whatever it is called: To do, In progress, Done or Canceled. */
export type Category = 'to-do' | 'in-progress' | 'done' | 'canceled';

/** What types.json says of the status category: which types of record have one, its choices and their groups. */
export const statusCategory = definitions.calculated.find(({ how }) => how === 'status-category');

const open = new Set(
  (statusCategory?.groups ?? []).filter((group) => group.id === 'open').flatMap((group) => group.choices),
);

/** Whether nothing is left to do, because it is done or nobody will do it. */
export const isOver = (category: Category): boolean => !open.has(category);
