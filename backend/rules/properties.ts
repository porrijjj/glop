import { definitions } from './definitions.ts';
import { duplicates } from './lists.ts';
import type { Property } from './shapes.ts';
import { extensionOf, ownId } from './whole-ids.ts';

const calculatedFor = (...types: string[]) =>
  definitions.calculated
    .filter(({ for: only }) => only === undefined || types.some((type) => type in only))
    .map((property) => property.id);

/** A property that a project or an extension adds to records. */
export interface RecordProperty extends Property {
  /** The types of records that can have it. */
  readonly types: readonly string[];
  /** Why nobody can change its values, such as that what they have to be isn't known here. */
  readonly fixed?: string;
}

/** What every epic and task has a property for, so nobody can add another one with that ID. */
const taskProperties: ReadonlySet<string> = new Set(
  ['status', 'assignee', 'epic', 'requested-by', 'branch', 'pull-request', 'at', 'created'].concat(
    calculatedFor('epic', 'task'),
  ),
);

/** What every asset, validation and tool has a property for, by ID and by name, so no tag group can be called that. */
export const assetProperties: ReadonlySet<string> = new Set(
  ['status', 'area', 'asset-type', 'tags', 'stage', 'stages', 'at', 'updated', 'created'].concat(
    ['needed', 'requirement', 'on', 'runs-on'],
    calculatedFor('asset'),
  ),
);

/** The year has four digits, from 0001. */
const isDate = (text: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(text) || text.startsWith('0000')) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
};

const FITS: Readonly<Record<Property['kind'], (value: unknown, property: Property) => boolean>> = {
  choice: (value, { choices = [] }) => choices.some((choice) => choice.id === value),
  number: Number.isFinite,
  share: (value) => typeof value === 'number' && value >= 0 && value <= 1,
  date: (value) => typeof value === 'string' && isDate(value),
  text: (value) => typeof value === 'string' && value.trim() !== '',
};

/** Whether a property can have this value. A date is written like 2026-01-31. */
export const fits = (property: Property, value: unknown): boolean => FITS[property.kind](value, property);

/** A value as a sentence shows it. */
export const quoted = (value: unknown): string => JSON.stringify(value);

type Named = Pick<Property, 'id' | 'name' | 'choices'>;
/** What is wrong with the properties an extension defines for its files, and with any others. */
export const propertyProblems = (properties: readonly Named[]): string[] => [
  ...duplicates(properties, 'property'),
  ...properties.flatMap((property) => duplicates(property.choices ?? [], `${property.id} choice`)),
];

/** What a file says about who did something. Each is an option of the glop command, as every property is. */
const WHO = new Set(['by', 'info']);

/** What is wrong with those that a project or an extension adds to records. */
export const addedProblems = (properties: readonly (Named & Pick<RecordProperty, 'types'>)[]): string[] => [
  ...propertyProblems(properties),
  ...properties.flatMap(({ id, name, types }) => {
    const has = types.filter((type) => (type === 'asset' ? assetProperties : taskProperties).has(id));
    return has.length === 0
      ? []
      : `Property ${name}: reserved name (every ${has.includes('asset') ? 'asset' : 'task'} already has ${id})`;
  }),
  ...properties
    .filter(({ id }) => WHO.has(id))
    .map(
      ({ id, name }) =>
        `Property ${name} needs another name, because the glop command already uses ${id} to say who did something`,
    ),
];

interface Known {
  readonly type: string;
  readonly properties: readonly RecordProperty[];
  /** Whether an extension can be used here. Nobody can say anything about the values of others. */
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
      if (extension === '') return `properties.json has no property with ID ${id}`;
      return isHere(extension) ? `The extension ${extension} has no property ${ownId(id)}` : [];
    }
    const { name, kind, types, fixed } = property;
    if (!types.includes(type)) return `Property ${name} is not for ${type}s, so remove it`;
    if (fixed !== undefined || fits(property, value)) return [];
    return `${name}: ${quoted(value)} is not a valid ${kind} value`;
  });
