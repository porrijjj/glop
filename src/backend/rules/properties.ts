import { calledHere, definitions, hasType, ownProperty, slotsOf } from './definitions.ts';
import { duplicates, idsOf, instead } from './lists.ts';
import { address } from '#calls/shapes/address.ts';
import type { Property, RecordProperty, Whose } from './shapes.ts';
import { nameOf, recordsOf } from './type-names.ts';
import { extensionOf, ownId } from './whole-ids.ts';

export type { Whose };

/** Nobody can add another property with one of these IDs, whatever has it. */
export const RESERVED = new Set(idsOf(definitions.properties));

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

/** Whether a property or a choice is for records of this subtype. */
export const isFor = ({ subtypes }: Pick<RecordProperty, 'subtypes'>, subtype: string | undefined): boolean =>
  subtypes === undefined || (subtype !== undefined && subtypes.includes(subtype));

type Having = Pick<RecordProperty, 'types' | 'subtypes'>;
/** Whether a record of this type can have a property. */
export const isOf = (one: Having, { type, subtype }: Whose): boolean => hasType(one.types, type) && isFor(one, subtype);
const isWithoutSteps = ({ savedWithoutSteps = [] }: Pick<RecordProperty, 'savedWithoutSteps'>, whose: Whose) =>
  whose.withoutSteps === true && hasType(savedWithoutSteps, whose.type);
/** Whether nobody can say a value for it, since it is calculated there. */
export function isCalculated(
  one: Pick<RecordProperty, 'types' | 'calculated' | 'savedWithoutSteps'>,
  whose: Whose,
): boolean {
  // What is said for the type itself counts more than what is said for all that extensions bring
  const type = one.types.includes(whose.type) ? whose.type : calledHere(whose.type);
  return one.calculated?.includes(type) === true && !isWithoutSteps(one, whose);
}
/** Whether it can have several values there. */
export const isSeveral = (one: Pick<RecordProperty, 'several' | 'savedWithoutSteps'>, whose: Whose): boolean =>
  hasType(one.several ?? [], whose.type) && !isWithoutSteps(one, whose);

type Holds = Pick<RecordProperty, 'kind' | 'choices'>;
const FITS: Readonly<Record<Holds['kind'], (value: unknown, property: Holds) => boolean>> = {
  choice: (value, { choices = [] }) => (choices === 'any' ? isText(value) : choices.some(({ id }) => id === value)),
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

/** Somebody who reads what is wrong with a file doesn't need all of them. */
const MOST_CHOICES = 10;

/** Why a property can't have this value, with the choices it can have as people read them. */
export function whyNoValue(
  { name, kind, choices = [] }: Holds & Pick<Named, 'name'>,
  value: unknown,
  subtype?: string,
) {
  if (kind === 'link') return `${name}: ${wrongAddress(value)}`;
  if (kind !== 'choice' || choices === 'any') return `${name}: ${quoted(value)} is not a valid ${kind} value`;
  const all = choices.filter((one) => isFor(one, subtype)).map((one) => one.name);
  return `${typeof value === 'string' ? ownId(value) : quoted(value)} is not a value of ${name}${instead(all, MOST_CHOICES)}`;
}

type Named = Pick<Property, 'id' | 'name'> & {
  /** Or that others add all of them. */
  readonly choices?: Property['choices'] | 'added';
};
/** What is wrong with the properties an extension defines for its files, and with any others. */
export const propertyProblems = (properties: readonly Named[]): string[] => [
  ...duplicates(properties, 'property'),
  ...properties.flatMap(({ id, choices = [] }) => (choices === 'added' ? [] : duplicates(choices, `${id} choice`))),
];

/** Options of the glopper command, as every property is. In a file they hold more than one value. */
const OPTIONS = new Set(['info', 'not']);

/** What is wrong with those that a project or an extension adds to records, and with the choices it adds to those of Glopper. */
export const addedProblems = (
  properties: readonly Named[],
  more: readonly { readonly property: string; readonly choices: NonNullable<Property['choices']> }[],
): string[] => [
  ...propertyProblems(properties),
  ...Array.from(
    Map.groupBy(more, ({ property }) => property),
    ([id, all]) =>
      duplicates(
        all.flatMap(({ choices }) => choices),
        `${id} choice`,
      ),
  ).flat(),
  ...properties
    .filter(({ id }) => RESERVED.has(id))
    .map(({ id }) => `Property ID ${id} is reserved for a built-in property. Choose another ID`),
  ...properties
    .filter(({ id }) => OPTIONS.has(id))
    .map(({ id, name }) => `Property ${name} conflicts with the reserved glopper option --${id}. Choose another ID`),
];

interface Known extends Whose {
  readonly properties: readonly RecordProperty[];
  /** Whether an extension can be used here, or the project's own properties without one. Nobody can say anything about the values of others. */
  readonly isHere: (extension: string) => boolean;
  /** Whether a property that others add choices to can have more than it has here, so nothing names those it has. */
  readonly lacksChoices?: true;
}

/** What a sentence calls the finer type of a record, or its type when that has none or when an extension brings it. */
const subtypeOf = (type: string): string => {
  const { subtype } = slotsOf(type);
  return subtype === undefined ? nameOf(type) : ownProperty(subtype).name.toLowerCase();
};

/** Why it can't have this one value. */
function whyNot(property: RecordProperty, value: unknown, { type, subtype, lacksChoices }: Known): string[] {
  const { name, choices = [] } = property;
  if (!fits(property, value)) {
    const isPart = lacksChoices && property.grows;
    return [whyNoValue(isPart ? { ...property, choices: [] } : property, value, subtype)];
  }
  const choice = choices === 'any' ? undefined : choices.find(({ id }) => id === value);
  return choice && !isFor(choice, subtype)
    ? [`${name}: ${choice.name} is not available for this ${subtypeOf(type)}. Remove it`]
    : [];
}

/** What is wrong with the values that a record of this type has for them. */
export const valueProblems = (values: Readonly<Record<string, unknown>>, known: Known): string[] =>
  Object.entries(values).flatMap(([id, value]) => {
    const { type, properties, isHere } = known;
    const property = properties.find((one) => one.id === id);
    const extension = extensionOf(id);
    if (!property) {
      if (!isHere(extension)) return [];
      return extension === ''
        ? `properties.json has no property with ID ${id}`
        : `Extension ${extension} has no property with ID ${ownId(id)}`;
    }
    const { name, types, fixed, grows } = property;
    if (!hasType(types, type)) return `Property ${name} does not apply to ${recordsOf(type)}. Remove it`;
    if (!isFor(property, known.subtype))
      return `Property ${name} is not available for this ${subtypeOf(type)}. Remove it`;
    if (isCalculated(property, known)) return `${name} is calculated and cannot be set in a file. Remove it`;
    if (fixed !== undefined) return [];
    const all: unknown[] = [value].flat();
    if (all.length > 1 && !isSeveral(property, known))
      return `${name} can only have one value, but has ${all.length}. Keep one and remove the rest.`;
    // Nobody can say anything about a choice of an extension that isn't here either
    const here = grows ? all.filter((one) => isHere(extensionOf(String(one)))) : all;
    return here.flatMap((one) => whyNot(property, one, known));
  });
