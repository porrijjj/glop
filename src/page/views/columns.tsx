/** The columns of a table, and what each of them holds. */
import { recordId } from '#calls/shapes/ids.ts';
import type { Found } from '#page/data/lines.ts';
import { NameRoom, type Column } from '#page/pieces/table.tsx';
import { Value } from '#page/pieces/value.tsx';
import { startsDown } from './arrangement.ts';
import { inPlaceOf, valueOf, type Said, type Shown } from './facts.tsx';
import { useSetupById, type Property } from './named.ts';
import { useOrder } from './order.ts';
import { isSplit } from './rows.ts';

/** What stands in a column: a property, or the words of the records, which go on in more lines. */
export type Fact = Property | { id: 'about'; name: string; kind: 'words' };

/** Where a record stands, then its words when they have a name, then the rest. */
export function useFacts({ columns, types }: Found): Fact[] {
  const { properties, standings, typeOf } = useSetupById();
  const isStanding = ({ id }: Property) => standings.has(id);
  const all = columns.flatMap((id) => properties.get(id) ?? []);
  // Where some records have words of another kind, they say nothing together
  const [name, ...others] = new Set(types.map((type) => typeOf({ type })?.column));
  return [
    ...all.filter(isStanding),
    ...(name === undefined || others.length > 0 ? [] : [{ id: 'about', name, kind: 'words' } as const]),
    ...all.filter((one) => !isStanding(one)),
  ];
}

export function cellOf(shown: Shown, row: Said, property: Property) {
  const value = valueOf(shown, row, inPlaceOf(shown, row, property));
  return value && <Value oneLine value={value} />;
}

/** No record at all, which says only what takes the most room. */
const NOBODY = recordId.parse('');

/** Another date of the same year, with two digits wherever there can be two. */
const widestDate = (at: string) => `${at.slice(0, 4)}-12-28${at.includes('T') ? 'T22:28' : ''}`;

function widestOf(shown: Shown, { widest = {} }: Found, property: Property) {
  const own = widest[property.id];
  if (own === undefined) return {};
  const value = property.kind.startsWith('date') && typeof own === 'string' ? widestDate(own) : own;
  const [status] = Array.isArray(value) ? value : [];
  const said = { id: NOBODY, properties: { [property.id]: value }, ...(status !== undefined && { status }) };
  return { widest: cellOf(shown, said, property) };
}

/** The longest name, as far in as a record is that stands under nothing but a heading. */
function nameIn({ widest = {}, groups, nests, picture }: Found, { id }: Property) {
  const name = widest[id];
  return typeof name === 'string' ? (
    <NameRoom name={name} depth={isSplit(groups) ? 1 : 0} hasArrow={nests} picture={{ widest: picture }} />
  ) : undefined;
}

/** A click on a heading sorts by it, and another click turns it around. Nobody looks for an order in the words. */
export function useColumns(shown: Shown, keeps: string, found: Found, facts: readonly Fact[]): Column[] {
  const { by, down, onSort } = useOrder(keeps, found);
  const sorting = (property: Property) => {
    const isBy = property.id === by;
    return {
      ...(isBy && { sorted: down ? ('descending' as const) : ('ascending' as const) }),
      onSort: () => onSort(property.id, isBy ? !down : startsDown(property)),
    };
  };
  const name = shown.byId.properties.get('name');
  return [
    { id: 'name', name: 'Name', ...(name && { ...sorting(name), widest: nameIn(found, name) }) },
    ...facts.map((fact): Column => {
      const { id, name: heading } = fact;
      if (fact.kind === 'words') return { id, name: heading, reads: true };
      return Object.assign({ id, name: heading }, sorting(fact), widestOf(shown, found, fact));
    }),
  ];
}
