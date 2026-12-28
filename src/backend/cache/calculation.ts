/** How the values of one property are calculated for one type of record, once everything in its definition is looked up. */
import { lookOf, type OfOthers } from '#backend/rules/calculation.ts';
import { addressesOf } from './link-names.ts';

/** How records of one type get a property, by the IDs that properties and choices have in the project. */
export interface Calculation {
  readonly property: string;
  readonly type: string;
  readonly from: OfOthers | 'itself';
  /** The types of the records it looks at. */
  readonly types: readonly string[];
  /** Every choice in order, for one that has a list of them. */
  readonly choices?: readonly string[];
  /** Whether its values are links, which come with their addresses. */
  readonly isLink?: true;
}

/** The property that names the records it looks at, if it looks at any. */
export function nameIn({ from }: Calculation): string | undefined {
  if (from === 'itself') return undefined;
  const look = lookOf(from);
  if ('by' in look) return look.by;
  return 'through' in look ? look.through : undefined;
}
/** All that it asks what it looks at. */
export function asksOf({ from, isLink }: Calculation): readonly string[] {
  if (from === 'itself') return [];
  const { filter = {} } = lookOf(from);
  if ('share' in from) return [...Object.keys(filter), ...Object.keys(from.share.done)];
  if ('count' in from) return Object.keys(filter);
  const { property } = from.values;
  return [...Object.keys(filter), property, ...(isLink ? [addressesOf(property)] : [])];
}
