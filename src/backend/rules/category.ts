import { definitions } from './definitions.ts';

/** What a status counts as, whatever it is called: To do, In progress, Done or Canceled. */
export type Category = 'to-do' | 'in-progress' | 'done' | 'canceled';

const own = definitions.properties.find(({ id }) => id === 'status-category');
/** Its choices, each with the look that every status of it has. */
export const categories = typeof own?.choices === 'object' ? own.choices : [];

const open = new Set((own?.groups ?? []).filter((group) => group.id === 'open').flatMap((group) => group.choices));

/** Whether nothing is left to do, because it is done or nobody will do it. */
export const isOver = (category: Category): boolean => !open.has(category);
