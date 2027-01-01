/** The types of extensions that a property or its choices name. */
import { toUse } from '#backend/rules/lists.ts';
import type { Possible } from '#backend/rules/staged-type.ts';
import { extensionOf, inWords, isWhole } from '#backend/rules/whole-ids.ts';
import { type ADDED, listedChoices, notFor, type OwnProperty } from './property.ts';

type Naming = Pick<OwnProperty, 'filter'> & {
  readonly choices?: readonly Pick<OwnProperty, 'filter'>[] | typeof ADDED;
};

/** The subtypes that it names, with the property that says each. */
const namedSubtypes = (one: Naming): (readonly [by: string, subtype: string])[] =>
  [one, ...listedChoices(one.choices)].flatMap(({ filter: own = {} }) =>
    Object.entries(own).flatMap(([by, some = []]) => [some].flat().map((named) => [by, named] as const)),
  );

/** The types that a property and its choices are for, as far as they name any, with what says them. */
export const subtypesIn = (one: Naming): string[] => [...new Set(namedSubtypes(one).flat().filter(isWhole))];

/** The types of extensions that have it or that it names. */
export const wholeTypesIn = ({ types = {}, several = [], of = [] }: Partial<OwnProperty>): string[] => [
  ...new Set([...Object.keys(types), ...several, ...of].filter(isWhole)),
];

/** Gives all of an extension, or none while nobody can tell. */
export type TypesOf = (extension: string) => readonly Possible[] | undefined;
type Named = Partial<OwnProperty> & Naming & { readonly name: string };

/** The first of its types whose records never have what its filter asks for, so none of them would ever have the property. */
function withoutFilter({ name, types = {}, filter: own = {} }: Named, typesOf: TypesOf): string[] {
  const named = namedSubtypes({ filter: own });
  const fitting = named.map(([by, subtype]) =>
    typesOf(extensionOf(subtype))?.find((its) => its.by === by && its.subtype === subtype),
  );
  // Nobody can tell while one isn't there, which is said already
  if (fitting.length === 0 || fitting.includes(undefined)) return [];
  const without = Object.keys(types).find((type) => !fitting.some((its) => its?.type === type));
  return without === undefined ? [] : [`Property ${name}: ${notFor(Object.keys(own), without)}`];
}

/** What is wrong with the types that this names, one sentence each. Another one can be right. */
export function unknownIn(one: Named, typesOf: TypesOf): string[] {
  const unknown = (what: string, named: string, known: readonly string[] | undefined) =>
    known && !known.includes(named) ? [`Property ${one.name}: unknown ${what} ${named}${toUse(known)}`] : [];
  return [
    ...wholeTypesIn(one).flatMap((named) => {
      const own = typesOf(extensionOf(named))?.filter(({ subtype }) => subtype === undefined);
      const known = own?.map(({ type: its }) => its);
      return unknown('type', named, known);
    }),
    ...new Set(
      namedSubtypes(one).flatMap(([by, named]) =>
        unknown(
          inWords(by),
          named,
          typesOf(extensionOf(named))?.flatMap((its) =>
            its.by === by && its.subtype !== undefined ? its.subtype : [],
          ),
        ),
      ),
    ),
    ...withoutFilter(one, typesOf),
  ];
}
