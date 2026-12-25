/** The words around a view: what its records are called, and what a filter calls having none of a property. */
import type { Found } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';
import { viewIn } from '#page/data/views.ts';
import { lower } from '#page/pieces/words.ts';

type Property = Setup['properties'][number];

/** A property can have its own word for that. */
export const noneOf = ({ name, none }: Property) => none ?? `No ${lower(name)}`;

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
  if (!type) return { find: 'Find work', after: () => '', many: 'work' };
  const { name, article, many } = type;
  const after = (count: number) => ` ${count === 1 ? lower(name) : many}`;
  if (viewIn(setup, asked.view)?.lines === 'days') return { find: 'Filter activity', after, many: 'activity' };
  return { find: `Find ${article} ${lower(name)}`, after, many };
}
