/** What a filter in a file means. */
import { definitions, type Filter } from './definitions.ts';

const GROUPS = new Map(
  definitions.properties.flatMap(({ id, groups = [] }) =>
    groups.map((group) => [`${id}/${group.id}`, group.choices] as const),
  ),
);

/** The choices a filter names. Any of them can stand for several, such as open. */
export const meant = (property: string, choices: readonly string[]): string[] =>
  choices.flatMap((choice) => GROUPS.get(`${property}/${choice}`) ?? [choice]);

/** Whether something says what a filter asks for. An empty choice is for saying nothing, and of several values any will do. */
export function fitsIn(filter: Filter = {}): (says: (property: string) => readonly (string | number)[]) => boolean {
  const all = Object.entries(filter).map(
    ([property, choices]) => [property, new Set(meant(property, [choices].flat().map(String)))] as const,
  );
  return (says) =>
    all.every(([property, wanted]) => {
      const said = says(property);
      return said.length === 0 ? wanted.has('') : said.some((one) => wanted.has(String(one)));
    });
}
