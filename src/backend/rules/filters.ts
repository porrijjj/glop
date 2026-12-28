/** What a filter in a file means. */
import { definitions, type Filter, subtypes } from './definitions.ts';

const GROUPS = new Map(
  definitions.properties.flatMap(({ id, groups = [] }) =>
    groups.map((group) => [`${id}/${group.id}`, group.choices] as const),
  ),
);

/** The choices a filter names. Any of them can stand for several, such as open. */
export const meant = (property: string, choices: readonly string[]): string[] =>
  choices.flatMap((choice) => GROUPS.get(`${property}/${choice}`) ?? [choice]);

/** The kinds of a type that these filters name, such as asset types. */
export const subtypesIn = (filters: ReadonlyMap<string, readonly string[]>): string[] =>
  Array.from(subtypes, (id) => filters.get(id) ?? []).flat();

type All = readonly (readonly [property: string, choices: readonly string[]])[];
const listed = (choices: Readonly<Record<string, unknown>>): All =>
  Object.entries(choices).map(([property, own]) => [property, [own].flat().map(String)]);

/** What something has to have, and what it must not. */
export const partsOf = ({ not = {}, ...has }: Filter = {}): { readonly has: All; readonly not: All } => ({
  has: listed(has),
  not: listed(not),
});

/** All that a filter asks about. */
export function asksIn(filter?: Filter): All {
  const { has, not } = partsOf(filter);
  return [...has, ...not];
}

type Says = (property: string) => readonly (string | number)[];

/** A test for each property it names. An empty choice is for saying nothing, and of several values any will do. */
const testsOf = (all: All) =>
  all.map(([property, choices]) => {
    const wanted = new Set(meant(property, choices));
    return (says: Says) => {
      const said = says(property);
      return said.length === 0 ? wanted.has('') : said.some((one) => wanted.has(String(one)));
    };
  });

/** Whether something says what a filter asks for. */
export function fitsIn(filter?: Filter): (says: Says) => boolean {
  const { has, not } = partsOf(filter);
  const [wanted, unwanted] = [testsOf(has), testsOf(not)];
  return (says) => wanted.every((isFit) => isFit(says)) && !unwanted.some((isFit) => isFit(says));
}
