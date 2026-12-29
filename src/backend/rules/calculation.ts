/**
 * How a value comes from what others say, for Glopper's own properties and for those that somebody adds. Each looks at
 * several things, which are other records, or the steps or comments of a record, and asks what those say.
 */
import { type Category, isOver } from './category.ts';
import type { Look, ValueFrom } from './definitions.ts';
import { fitsIn } from './filters.ts';
import { categoryOfStep } from './statuses.ts';

export type Value = string | number;
/** What one of them says for a property. */
export type Says = (property: string) => readonly Value[];

/** Something a record holds itself, such as a step or a comment. */
export interface Held {
  readonly workflowProgress?: string;
  readonly resolved?: boolean;
  /** The user who works on it. */
  readonly by?: string;
}

export type OfOthers = Extract<ValueFrom, { count: unknown } | { share: unknown } | { values: unknown }>;

/** Whether it comes from others, in a way that data says. */
export const isOfOthers = (from: ValueFrom | undefined): from is OfOthers =>
  typeof from === 'object' && !('info' in from);

export function lookOf(from: OfOthers): Look {
  if ('count' in from) return from.count;
  return 'share' in from ? from.share : from.values;
}

/** Once a record is over, nothing in it is left to do, whatever its steps say. */
export const categoryIn = ({ workflowProgress = '' }: Held, record: Category | undefined): Category =>
  record !== undefined && isOver(record) ? record : categoryOfStep(workflowProgress);

type Asks = Readonly<Record<string, (one: Held, record: Category | undefined) => Value | undefined>>;
/** What a filter can ask about what a record holds itself, and what `values` can take from there. */
export const HELD: Readonly<Record<'steps' | 'comments', Asks>> = {
  steps: {
    'workflow-progress': ({ workflowProgress }) => workflowProgress,
    'status-category': categoryIn,
    assignee: ({ by }) => by,
  },
  comments: { resolved: ({ resolved = false }) => String(resolved) },
};
/** `record` is what the one that holds it counts as. */
export const heldSays =
  (list: keyof typeof HELD, one: Held, record: Category | undefined): Says =>
  (property) =>
    [HELD[list][property]?.(one, record) ?? []].flat();

/** The value of a record, from all that it looks at. Nobody looks for the records with none of something, so that is nothing. */
export function valuesOf(from: OfOthers, all: readonly Says[]): readonly Value[] {
  const seen = all.filter(fitsIn(lookOf(from).filter));
  if ('values' in from) return [...new Set(seen.flatMap((says) => says(from.values.property)))];
  if (seen.length === 0) return [];
  if ('count' in from) return [seen.length];
  const { done, property } = from.share;
  const isDone = fitsIn(done);
  const counted = (says: Says) => (property === undefined ? 0 : Number(says(property)[0] ?? 0));
  const each = seen.map((says) => (isDone(says) ? 1 : counted(says)));
  // In one order, since the sum of the same numbers can differ a little in another
  return [each.toSorted((a, b) => a - b).reduce((sum, one) => sum + one, 0) / seen.length];
}
