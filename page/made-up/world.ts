/** What the made-up answers are made from: some records, and how each tab arranges them at first. */
import type { Output } from './server.ts';

export type Setup = Omit<Output<'project'>, 'version'>;
export type Row = Output<'show'>['row'];
export type Happened = Extract<Output<'find'>['lines'][number], { event: unknown }>['event'];
export type Property = Setup['properties'][number];

/** What a tab gathers and how it starts. */
export interface Gathers {
  has: (row: Row) => boolean;
  filters?: Record<string, string[]>;
  /** Without it nothing splits them. */
  group?: string;
  sort: string;
  down: boolean;
  /** What it can have, for while it is empty. */
  types?: string[];
  /** Whether they stand under each other. */
  nests?: boolean;
  /** It gathers those of what happened instead. */
  log?: (event: Happened) => boolean;
}

export interface World {
  setup: Setup;
  rows: Row[];
  /** The newest first. */
  events: readonly Happened[];
  /** By PAGE/TAB. */
  tabs: Record<string, Gathers>;
  /** What a section of Details gathers, by its ID. */
  sections: Record<string, (record: string) => Gathers>;
  /** Those a record sits under, by its ID. */
  above: (id: string) => readonly string[];
}

/** The choices of a record, and the rest as it is. */
export function valueOf(setup: Setup, row: Row, property: string) {
  if (property === 'name') return row.name;
  if (property === 'type') return row.type === undefined ? undefined : [String(row.type)];
  if (property === 'status') return row.status === undefined ? undefined : [String(row.status)];
  if (property === 'status-category') {
    const status = setup.properties.find(({ id }) => id === 'status')?.choices?.find(({ id }) => id === row.status);
    return status?.category === undefined ? undefined : [String(status.category)];
  }
  const value = row.properties[property];
  return Array.isArray(value) ? value.map(String) : value;
}

/** Its choices, and one empty one when it has none. */
export function choicesOf(setup: Setup, row: Row, property: string): string[] {
  const value = valueOf(setup, row, property);
  return Array.isArray(value) && value.length > 0 ? value : [''];
}
