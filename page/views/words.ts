/** The words around a view: what its records are called, and what a filter calls all of a property and none of it. */
import type { Found } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';

type Property = Setup['properties'][number];

/** Inside a sentence. What is written in capitals stays. */
export const lower = (name: string) =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));

/** Having any choice of a property, and having none, which it can have its own word for. */
export const allOf = ({ name }: Property) => `Any ${lower(name)}`;
export const noneOf = ({ name, none }: Property) => none ?? `No ${lower(name)}`;

/** What the records of a tab are called. */
export interface Things {
  find: string;
  /** After the number of all of them, with a space. Work has none, since it can't be counted. */
  after: (all: number) => string;
  many: string;
}

/** Records of one type go by its words, and some mixes by those of one of theirs. Any other is work. */
export function useThings({ types: own, called }: Pick<Found, 'types' | 'called'>): Things {
  const { types } = useProject().setup;
  const type = types.find(({ id }) => id === (own.length === 1 ? own[0] : called));
  if (!type) return { find: 'Find work', after: () => '', many: 'work' };
  const { name, article, many } = type;
  return {
    find: `Find ${article} ${lower(name)}`,
    after: (count) => ` ${count === 1 ? lower(name) : many}`,
    many,
  };
}
