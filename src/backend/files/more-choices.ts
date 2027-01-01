/** The choices that a project or an extension adds to a property of somebody else, and all that its rules can then ask about. */
import { z } from 'zod';
import { definitions, hasType, ownProperty, saysFor } from '#backend/rules/definitions.ts';
import type { Choice, ChoiceProperty } from '#backend/rules/shapes.ts';
import { isWhole, ownId, wholeIn } from '#backend/rules/whole-ids.ts';
import { saidForEach, typesMeant } from '#backend/rules/work.ts';
import { whole } from './pieces.ts';
import { choices, choicesIn, filter, forSubtypes, isGrowing, type OwnProperty, property } from './property.ts';
import { type TypesOf, unknownIn } from './property-names.ts';

/** Those of Glopper that others add choices to. */
const GROWING = definitions.properties.filter(
  ({ choices: which, types }) => which === 'added' && Object.values(types).includes('saved'),
);
const OF_GLOPPER = GROWING.map(({ id }) => id);
/** Choices for one of them, or for one of an extension that others add choices to. */
export const moreChoices = z.strictObject({
  property: z
    .string()
    .refine(
      (id) => OF_GLOPPER.includes(id) || whole.safeParse(id).success,
      `use ${OF_GLOPPER.join(', ')}, or EXTENSION/ID for a property from an extension that accepts more choices`,
    ),
  filter,
  choices,
});
/** What a project says of both, in `properties.json`. */
export const ofProject = {
  properties: z.array(
    // Nobody else knows a property of one project
    property
      .refine((one) => !isGrowing(one), {
        path: ['choices'],
        error: '"added" only works in an extension; list the choices here',
      })
      .refine((one) => !one.nests, { path: ['nests'], error: 'only works in an extension; remove it' }),
  ),
  /** What it adds to the choices of a property of Glopper or of an extension. */
  choices: z.array(moreChoices).exactOptional(),
};
export type MoreChoices = z.output<typeof moreChoices>;
/** The choices that an extension adds to a property. */
export interface BroughtChoices extends MoreChoices {
  readonly extension: string;
  /** What that extension is called. */
  readonly by: string;
}

/** What a project or an extension adds. */
export interface Declares {
  readonly properties?: readonly OwnProperty[];
  readonly choices?: readonly MoreChoices[];
}
/** Whose that is. The project has an empty ID. */
export interface Declaring extends Declares {
  readonly id: string;
}

const wholeFrom = (extension: string, id: string) => (extension === '' ? id : wholeIn(extension, id));

/**
 * The choice properties that the rules of `own` can ask these types of records about: what records say, and not what is
 * calculated. `others` are the extensions that it needs.
 */
export function askableIn(
  records: readonly string[],
  own: Declaring,
  others: readonly Declaring[] = [],
): ChoiceProperty[] {
  const all = [own, ...others];
  const savedIn = ({ types }: { readonly types: Readonly<Record<string, unknown>> }) =>
    records.filter((one) => saysFor(saidForEach(types), one) === 'saved');
  const addedTo = (id: string): Choice[] =>
    all.flatMap((by) =>
      (by.choices ?? []).filter(({ property: to }) => to === id).flatMap((one) => choicesIn(one, by.id)),
    );
  const grown = GROWING.map(({ id, name, types, several = [] }) => {
    const choicesOf = addedTo(id);
    return {
      id,
      name,
      kind: 'choice' as const,
      types: savedIn({ types }),
      several,
      choices: choicesOf,
      grows: true as const,
    };
  });
  const brought = all.flatMap(({ id: extension, properties = [] }) =>
    properties
      .filter((one) => one.kind === 'choice' && savedIn(one).length > 0)
      .map((one): ChoiceProperty => {
        const id = wholeFrom(extension, one.id);
        return Object.assign(
          {
            id,
            name: one.name,
            kind: 'choice' as const,
            types: savedIn(one),
            several: records.filter((its) => hasType(typesMeant(one.several ?? []), its)),
            choices: isGrowing(one) ? addedTo(id) : choicesIn(one),
          },
          isGrowing(one) && { grows: true as const },
          forSubtypes(one),
        );
      }),
  );
  return [...grown.filter((one) => one.choices.length > 0), ...brought];
}

/** What is wrong with the types that these name, one sentence each. */
export const unknownTypes = ({ properties = [], choices: more = [] }: Declares, typesOf: TypesOf): string[] => [
  ...properties.flatMap((one) => unknownIn(one, typesOf)),
  ...more.flatMap(({ property: to, ...one }) =>
    unknownIn({ ...one, name: isWhole(to) ? to : ownProperty(to).name }, typesOf),
  ),
];

/** Why nobody can add choices to this property of an extension. None for one of Glopper, or for one that takes them. */
export function whyNoMore(to: string, { id, properties = [] }: Declaring): string | undefined {
  const found = properties.find((one) => one.id === ownId(to));
  if (!found) return `extension ${id} has no property ${ownId(to)}`;
  return isGrowing(found) ? undefined : 'this property does not accept more choices';
}

/** The properties of extensions that these add choices to, each once. */
export const extendedBy = (more: readonly MoreChoices[]): string[] => [
  ...new Set(more.map(({ property: to }) => to).filter(isWhole)),
];
