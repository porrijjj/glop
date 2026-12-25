import { definitions } from './definitions.ts';
import { duplicates } from './lists.ts';
import type { Property } from './shapes.ts';

const calculatedFor = (...types: string[]) =>
  definitions.calculated
    .filter(({ for: only }) => only === undefined || types.some((type) => type in only))
    .map((property) => property.id);

/** What every epic and task has a property for, so a project cannot add another one with that ID. */
export const taskProperties: ReadonlySet<string> = new Set(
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

/** What is wrong with the properties a project or an extension defines. */
export const propertyProblems = (properties: readonly Property[]): string[] => [
  ...duplicates(properties, 'property'),
  ...properties.flatMap((property) => duplicates(property.choices ?? [], `${property.id} choice`)),
];
