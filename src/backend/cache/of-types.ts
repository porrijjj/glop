/** The properties that records of some types have: those that types.json lists, and those that extensions and the project add. */
import { placed } from '#backend/files/entries.ts';
import { definitions, type OwnProperty } from '#backend/rules/definitions.ts';
import type { Named } from '#backend/rules/lists.ts';
import { OWN } from '#backend/rules/pills.ts';
import type { Extension, Tag, TagGroup } from '#backend/rules/shapes.ts';
import { INVALID, statusLike } from '#backend/rules/statuses.ts';
import type { Status } from '#backend/rules/tasks.ts';
import type { Choice, Property } from './properties.ts';
import type { Added } from './record-properties.ts';

/** What the shared files of a project declare. */
export interface Declared {
  readonly statuses: readonly Status[];
  readonly properties: readonly Added[];
  readonly tags: readonly Tag[];
  readonly tag_groups: readonly TagGroup[];
  readonly extensions: readonly Extension[];
}

/** The first of Glopper's own that stands behind all that somebody adds. */
const BEHIND_ADDED = 'branch';

const named = (rows: readonly Named[]): Choice[] => rows.map(({ id, name }) => ({ id, name }));

/** The choices it has by itself. */
function choicesOf({ choices }: OwnProperty | Added): readonly Choice[] | undefined {
  if (choices === 'types') return named(definitions.types);
  if (choices === 'user-types') return named(definitions.types.flatMap((type) => type.types ?? []));
  return typeof choices === 'object' ? choices : undefined;
}

/** What lists know of a user or a record. It is a choice there. */
function nameable({ id, kind, others, of }: OwnProperty | Added): Partial<Property> {
  if (kind === 'user') return others ? { who: true } : { from: 'user' };
  // What can sit under it can also stand under one that nothing names yet, so all of them are choices
  const from = definitions.parents.find((way) => way.id === id)?.parent;
  return from === undefined ? { ...(of && { of }) } : { from };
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
    ...((isNamed || plain === true || declared.choices === 'any') && { names: true }),
    ...(choices && { choices }),
    ...(icon !== undefined && { icon }),
    ...('none' in declared && { none: declared.none }),
    ...(before !== undefined && { before }),
    ...('after' in declared && { after: declared.after }),
    ...('drawing' in declared && { drawing: declared.drawing }),
  };
}

/** Whether only the record says it that something happened to. */
const isOfRecord = ({ types }: OwnProperty, all: readonly string[]) =>
  all.some((type) => {
    const source = types[type];
    return typeof source === 'object' && 'values' in source && 'through' in source.values;
  });

/** One of Glopper's own, for records of these types. Only those have a color that no other gets. */
function ours(one: OwnProperty, types: readonly string[] = []): Property {
  const color = OWN[one.id];
  return {
    ...listed(one),
    ...(color !== undefined && { color }),
    ...(isOfRecord(one, types) && { ofRecord: true }),
  };
}

export function own(id: string): Property {
  const found = definitions.properties.find((one) => one.id === id);
  if (!found) throw new Error(`types.json has no property ${id}`);
  return ours(found);
}

/** The properties that records of these types can have besides those of Glopper. */
export const addedTo = ({ properties }: Declared, ...types: readonly string[]): readonly Property[] =>
  properties.filter((one) => types.some((type) => one.types.includes(type))).map(listed);

interface More {
  /** What its records are in order of. That is known without being listed. */
  readonly order: Property;
  readonly added?: readonly Property[];
  /** What stands in the place of some of Glopper's own, by their IDs, such as every tag group in that of the tags. */
  readonly instead?: Readonly<Record<string, readonly Property[]>>;
}

/** All that records of these types have, in order. */
export function ofTypes(types: readonly string[], { order, added = [], instead = {} }: More): Property[] {
  const has = (one: OwnProperty) => one.id !== order.id && types.some((type) => type in one.types);
  const ofOurs = (one: OwnProperty) => (has(one) ? (instead[one.id] ?? [ours(one, types)]) : []);
  return placed(definitions.properties.flatMap((one) => (one.id === BEHIND_ADDED ? added : []).concat(ofOurs(one))));
}

export const statusOf = (choices: readonly Choice[]): Property => ({ ...own('status'), choices });

export const ofStatuses = ({ statuses }: Declared): Property =>
  statusOf([
    ...statuses.map(({ id, name, category, hollow }) => statusLike(id, name, category, { ...(hollow && { hollow }) })),
    INVALID,
  ]);
