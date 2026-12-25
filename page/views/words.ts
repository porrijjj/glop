/** The words around a view: what its records are called, and what a filter calls all of a property and none of it. */
import type { Found } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';

type Property = Setup['properties'][number];

/** Inside a sentence. What is written in capitals stays. */
export const lower = (name: string) =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));

export function many(name: string) {
  if (name.endsWith('y')) return `${name.slice(0, -1)}ies`;
  return /(?:s|x|ch|sh)$/u.test(name) ? `${name}es` : `${name}s`;
}

/** "Copies" to "copy". */
const oneOf = (name: string) =>
  lower(name)
    .replace(/ies$/u, 'y')
    .replace(/(?<end>x|ch|sh|ss)es$/u, '$<end>')
    .replace(/(?<end>[^s])s$/u, '$<end>');

/** Having any choice of a property, and having none. It can bring its own words for both. */
export function allOf({ name, all }: Property) {
  const own = lower(name);
  return all ?? `All ${/[^su]s$/u.test(own) ? own : many(own)}`;
}
export const noneOf = ({ name, none }: Property) => none ?? `No ${lower(name)}`;

/** What the records of a tab are called. */
export interface Things {
  find: string;
  /** After the number of all of them, with a space. Work has none, since it can't be counted. */
  after: (all: number) => string;
  many: string;
}

/** Records of one type go by its name, and some mixes have a name together. Any other is work. */
export function useThings({ types: own, called }: Pick<Found, 'types' | 'called'>): Things {
  const { types } = useProject().setup;
  const type = own.length === 1 ? types.find(({ id }) => id === own[0]) : undefined;
  const one = type ? lower(type.name) : called !== undefined && oneOf(called);
  if (one === false) return { find: 'Find work', after: () => '', many: 'work' };
  const all = many(one);
  return {
    find: `Find ${type?.article ?? 'a'} ${one}`,
    after: (count) => ` ${count === 1 ? one : all}`,
    many: all,
  };
}
