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

/** Whether something says what a filter asks for. An empty choice is for saying nothing. */
export function fitsIn(filter: Filter = {}): (one: Readonly<Record<string, string | undefined>>) => boolean {
  const all = Object.entries(filter).map(
    ([property, choices]) => [property, new Set(meant(property, [choices].flat().map(String)))] as const,
  );
  return (one) => all.every(([property, wanted]) => wanted.has(one[property] ?? ''));
}
