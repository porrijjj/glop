/** The words around a view: what its records are called. */
import type { Found } from '#page/data/lines.ts';
import { useProject } from '#page/data/project.ts';
import { isActivity } from '#page/data/views.ts';
import { lower } from '#calls/shapes/lower.ts';

/** What the records of a tab are called. */
export interface Things {
  find: string;
  /** After the number of all of them, with a space. Work has none, since it can't be counted. */
  after: (all: number) => string;
  many: string;
}

/** Records of one type go by its words, and some mixes by those of one of theirs. Any other is work, and events are activity. */
export function useThings({ types: own, called, asked }: Pick<Found, 'types' | 'called' | 'asked'>): Things {
  const { setup } = useProject();
  const type = setup.types.find(({ id }) => id === (own.length === 1 ? own[0] : called));
  if (!type) return { find: 'Search work', after: () => '', many: 'work' };
  const { name, many } = type;
  const after = (count: number) => ` ${count === 1 ? lower(name) : many}`;
  if (isActivity(setup, asked.view)) return { find: 'Search activity', after, many: 'activity' };
  return { find: `Search ${many}`, after, many };
}
