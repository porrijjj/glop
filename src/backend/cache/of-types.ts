/** The properties that records of some types have: those that types.json lists, and those that extensions and the project add. */
import { placed } from '#backend/files/entries.ts';
import {
  BROUGHT,
  calledHere,
  definitions,
  hasType,
  nestsUnder,
  type OwnProperty,
  ownProperty,
  saysFor,
  subtypes,
} from '#backend/rules/definitions.ts';
import type { Named } from '#backend/rules/lists.ts';
import { ownColorOf } from '#backend/rules/pills.ts';
import { RESERVED } from '#backend/rules/properties.ts';
import type { Extension } from '#backend/rules/shapes.ts';
import { INVALID, OF_STAGED, statusLike } from '#backend/rules/statuses.ts';
import type { Status } from '#backend/rules/by-hand.ts';
import type { Choice, Property } from './properties.ts';
import type { Added } from './added.ts';

/** What the shared files of a project declare. */
export interface Declared {
  readonly statuses: readonly Status[];
  /** With those of Glopper that records have saved values for. */
  readonly properties: readonly Added[];
  readonly extensions: readonly Extension[];
  /** The IDs of those that come with Glopper. Whatever they bring stands before what somebody installed. */
  readonly withGlopper?: ReadonlySet<string>;
  /** What the project brings itself to work with, if anything. */
  readonly own?: readonly Extension[];
  /** Who brings the guides that it has. */
  readonly guiding?: readonly Named[];
}

/** The first of Glopper's own that stands behind all that somebody adds. */
const BEHIND_ADDED = 'branch';

const named = (rows: readonly Named[]): Choice[] => rows.map(({ id, name }) => ({ id, name }));

/** The choices it has by itself. */
function choicesOf({ choices }: OwnProperty | Added): readonly Choice[] | undefined {
  if (choices === 'types') return named(definitions.types);
  if (choices === 'user-types') return named(definitions.types.flatMap((type) => type.types ?? []));
  if (typeof choices !== 'object') return undefined;
  return choices.map((choice) => {
    const { subtypes: types, ...said }: Choice & Pick<Added, 'subtypes'> = choice;
    return types ? { ...said, types } : said;
  });
}

/** What lists know of a user or a record. It is a choice there. */
function nameable(one: OwnProperty | Added): Partial<Property> {
  // What can sit under one can also stand under one that nothing names yet, so all of them are choices
  const from = nestsUnder(one);
  if (from !== undefined) return { from, nests: true };
  if (one.kind === 'user') return one.others ? { who: true } : { from: 'user' };
  return { ...(one.of && { of: one.of }) };
}

/** One the way lists know it, whoever declares it. */
function listed(declared: OwnProperty | Added): Property {
  const { id, name, kind, icon, before, plain } = declared;
  const isNamed = kind === 'user' || kind === 'record';
  const choices = choicesOf(declared);
  return {
    id,
    name,
    kind: isNamed ? 'choice' : kind,
    ...(isNamed && nameable(declared)),
    ...(kind === 'reaction' && { who: true }),
    ...((isNamed || plain === true || declared.choices === 'any') && { names: true }),
    ...(choices && { choices }),
    ...(icon !== undefined && { icon }),
    ...('none' in declared && { none: declared.none }),
    ...('about' in declared && { about: declared.about }),
    ...('detailsOnly' in declared && { detailsOnly: declared.detailsOnly }),
    ...(before !== undefined && { before }),
    ...('after' in declared && { after: declared.after }),
    ...('drawing' in declared && { drawing: declared.drawing }),
  };
}

/** One of Glopper's own, for records of these types. Only those have a color that no other gets. */
function ours(one: OwnProperty): Property {
  const color = ownColorOf(one.id);
  return {
    ...listed(one),
    ...(one.details_only && { detailsOnly: true }),
    ...(subtypes.has(one.id) && { subtype: true }),
    ...(color !== undefined && { color }),
  };
}

export const own = (id: string): Property => ours(ownProperty(id));

/** The properties that records of these types can have besides those of Glopper. */
export const addedTo = ({ properties }: Declared, ...types: readonly string[]): readonly Property[] =>
  properties.filter((one) => !RESERVED.has(one.id) && types.some((type) => hasType(one.types, type))).map(listed);

/** Those of Glopper that the project and its extensions add choices to, by their IDs. */
export const grown = ({ properties }: Declared): Readonly<Record<string, readonly Property[]>> =>
  Object.fromEntries(
    properties
      .filter(({ id, grows }) => grows === true && RESERVED.has(id))
      .map((one) => [one.id, [{ ...own(one.id), choices: choicesOf(one) ?? [] }]]),
  );

interface More {
  /** What its records are in order of. That is known without being listed. */
  readonly order: Property;
  readonly added?: readonly Property[];
  /** What stands in the place of some of Glopper's own, by their IDs, such as one with the choices that extensions add. */
  readonly instead?: Readonly<Record<string, readonly Property[]>>;
}

/** All that records of these types have, in order. */
export function ofTypes(types: readonly string[], { order, added = [], instead = {} }: More): Property[] {
  // Work can nest under any type that an extension brings
  const has = (one: OwnProperty) =>
    one.id !== order.id &&
    types.some(
      (type) =>
        saysFor(one.types, type) !== undefined || (one.with_nested !== undefined && calledHere(type) === BROUGHT),
    );
  const ofOurs = (one: OwnProperty) => {
    if (!has(one)) return [];
    const others = instead[one.id];
    if (others === undefined && one.choices === 'added') throw new Error(`${one.id}: nothing says its choices`);
    return others ?? [ours(one)];
  };
  return placed(definitions.properties.flatMap((one) => (one.id === BEHIND_ADDED ? added : []).concat(ofOurs(one))));
}

const statusOf = (choices: readonly Choice[]): Property => ({ ...own('status'), choices });

/** That of what goes through stages. */
export const ofStaged: Property = statusOf(OF_STAGED);

export const ofStatuses = ({ statuses }: Declared): Property =>
  statusOf([
    ...statuses.map(({ id, name, category, hollow }) => statusLike(id, name, category, { ...(hollow && { hollow }) })),
    INVALID,
  ]);
