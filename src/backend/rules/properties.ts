import { definitions } from './definitions.ts';
import { duplicates, idsOf, type Named as Row } from './lists.ts';
import { OF_ASSETS, OF_TASKS, OF_VALIDATIONS, OF_WORK } from './own-properties.ts';
import type { Sentence } from './sentence.ts';
import { address } from '#calls/shapes/address.ts';
import type { Property } from './shapes.ts';
import { extensionOf, ownId } from './whole-ids.ts';

/** The properties that records of these types have by themselves. */
function builtIn(own: Readonly<Record<string, string>>, ...types: readonly string[]): readonly Row[] {
  const calculated = definitions.calculated.filter(({ for: only }) => !only || types.some((type) => type in only));
  return [...calculated, ...Object.entries({ ...OF_WORK, ...own }).map(([id, name]) => ({ id, name }))];
}

/** A property that a project or an extension adds to records. */
export interface RecordProperty extends Omit<Property, 'kind'> {
  readonly kind: Property['kind'] | 'date-time' | 'link' | 'user' | 'record';
  /** The types of records that can have it. */
  readonly types: readonly string[];
  /** Those of them that can have several values. */
  readonly several?: readonly string[];
  /** The types of records that it can name. */
  readonly of?: readonly string[];
  /** Whether it can also have the name of somebody who isn't on the team. */
  readonly others?: true;
  /** Why nobody can change its values, such as that what they have to be isn't known here. */
  readonly fixed?: Sentence;
}

/** What every asset has a property for. */
export const assetProperties = builtIn(OF_ASSETS, 'asset');
/** What an asset, a validation or a tool can have a property for. */
export const extensionProperties = builtIn({ ...OF_ASSETS, ...OF_VALIDATIONS }, 'asset');

/** Nobody can add another property with one of these IDs. */
const TASK_IDS = new Set(idsOf(builtIn(OF_TASKS, 'epic', 'task')));
const ASSET_IDS = new Set(idsOf(assetProperties));
const VALIDATION_IDS = new Set(Object.keys(OF_VALIDATIONS));

/** The year has four digits, from 0001. */
const isDate = (text: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(text) || text.startsWith('0000')) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
};

const isMoment = (text: string) => {
  const at = new Date(text);
  return !Number.isNaN(at.getTime()) && at.toISOString() === text;
};
const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

type Holds = Pick<RecordProperty, 'kind' | 'choices'>;
const FITS: Readonly<Record<Holds['kind'], (value: unknown, property: Holds) => boolean>> = {
  choice: (value, { choices = [] }) => choices.some((choice) => choice.id === value),
  number: Number.isFinite,
  share: (value) => typeof value === 'number' && value >= 0 && value <= 1,
  date: (value) => typeof value === 'string' && isDate(value),
  'date-time': (value) => typeof value === 'string' && isMoment(value),
  link: (value) => address.safeParse(value).success,
  text: isText,
  // Whether there is such a user or record, only all records together can say
  user: isText,
  record: isText,
};

/** Whether a property can have this value. A date is written like 2026-01-31, and a moment like 2026-01-31T12:00:00.000Z. */
export const fits = (property: Holds, value: unknown): boolean => FITS[property.kind](value, property);

/** Why an address can't be one, without saying a password in it again. */
export const wrongAddress = (value: unknown): string => address.safeParse(value).error?.issues[0]?.message ?? '';

/** A value as a sentence shows it. */
export const quoted = (value: unknown): string => JSON.stringify(value);

type Named = Pick<Property, 'id' | 'name' | 'choices'>;
/** What is wrong with the properties an extension defines for its files, and with any others. */
export const propertyProblems = (properties: readonly Named[]): string[] => [
  ...duplicates(properties, 'property'),
  ...properties.flatMap((property) => duplicates(property.choices ?? [], `${property.id} choice`)),
];

/** What a file says about who did something. Each is an option of the glopper command, as every property is. */
const WHO = new Set(['by', 'info']);

/** What is wrong with those that a project or an extension adds to records. */
export const addedProblems = (properties: readonly (Named & Pick<RecordProperty, 'types'>)[]): string[] => [
  ...propertyProblems(properties),
  ...properties.flatMap(({ id, types }) => {
    const has = types.filter((type) => (type === 'asset' ? ASSET_IDS : TASK_IDS).has(id));
    return has.length === 0
      ? []
      : `Property ID ${id} is reserved because every ${has.at(-1)} already has it. Choose another ID`;
  }),
  ...properties
    .filter(({ id, types }) => VALIDATION_IDS.has(id) && types.includes('asset'))
    .map(({ id }) => `Property ID ${id} is reserved for a built-in property. Choose another ID`),
  ...properties
    .filter(({ id }) => WHO.has(id))
    .map(({ id, name }) => `Property ${name} conflicts with the reserved glopper option --${id}. Choose another ID`),
];

interface Known {
  readonly type: string;
  readonly properties: readonly RecordProperty[];
  /** Whether an extension can be used here, or the project's own properties without one. Nobody can say anything about the values of others. */
  readonly isHere: (extension: string) => boolean;
}

/** What is wrong with the values that a record of this type has for them. */
export const valueProblems = (
  values: Readonly<Record<string, unknown>>,
  { type, properties, isHere }: Known,
): string[] =>
  Object.entries(values).flatMap(([id, value]) => {
    const property = properties.find((one) => one.id === id);
    const extension = extensionOf(id);
    if (!property) {
      if (!isHere(extension)) return [];
      return extension === ''
        ? `properties.json has no property with ID ${id}`
        : `Extension ${extension} has no property with ID ${ownId(id)}`;
    }
    const { name, kind, types, several = [], fixed } = property;
    if (!types.includes(type)) return `Property ${name} does not apply to ${type}s. Remove it`;
    if (fixed !== undefined) return [];
    const all: unknown[] = [value].flat();
    if (all.length > 1 && !several.includes(type))
      return `${name} can only have one value, but has ${all.length}. Keep one and remove the rest.`;
    return all
      .filter((one) => !fits(property, one))
      .map((one) => `${name}: ${kind === 'link' ? wrongAddress(one) : `${quoted(one)} is not a valid ${kind} value`}`);
  });
