/** How the values of one property are calculated for one type of record, once everything in its definition is looked up. */
import { lookOf, type OfOthers } from '#backend/rules/calculation.ts';
import { type Filter, hasType } from '#backend/rules/definitions.ts';
import { partsOf } from '#backend/rules/filters.ts';
import { addressesOf } from './link-names.ts';

/** How records of one type get a property, by the IDs that properties and choices have in the project. */
export interface Calculation {
  readonly property: string;
  readonly type: string;
  /** The types that get it another way, where `type` is the word for all that extensions bring. */
  readonly besides?: readonly string[];
  readonly from: OfOthers | 'itself';
  /** The types of the records it looks at. */
  readonly types: readonly string[];
  /** Every choice in order, for one that has a list of them. */
  readonly choices?: readonly string[];
  /** Whether its values are links, which come with their addresses. */
  readonly isLink?: true;
}

/** Whether it is how a record of this type gets the property. */
export const isHow = ({ type, besides = [] }: Calculation, of: string | null): boolean =>
  of !== null && hasType([type], of) && !besides.includes(of);

/** The property that names the records it looks at, if it looks at any. */
export function nameIn({ from }: Calculation): string | undefined {
  if (from === 'itself') return undefined;
  const look = lookOf(from);
  if ('by' in look) return look.by;
  return 'through' in look ? look.through : undefined;
}

/** Whether it is worked out from what other records have for the same share, which can go on at any depth. */
export const goesOn = ({ property, from }: Calculation): boolean =>
  from !== 'itself' && 'share' in from && from.share.property === property;

const namesIn = (filter?: Filter): string[] => {
  const { has, not } = partsOf(filter);
  return [...has, ...not].map(([property]) => property);
};

/** All that it asks what it looks at. */
export function asksOf({ from, isLink }: Calculation): readonly string[] {
  if (from === 'itself') return [];
  const asked = namesIn(lookOf(from).filter);
  if ('share' in from) return [...asked, ...namesIn(from.share.done), ...[from.share.property ?? []].flat()];
  if ('count' in from) return asked;
  const { property } = from.values;
  return [...asked, property, ...(isLink ? [addressesOf(property)] : [])];
}

/** Whether its values come from several records, which have no order of their own. */
export const isGathered = ({ from }: Calculation): boolean =>
  from !== 'itself' && 'values' in from && 'by' in from.values;
