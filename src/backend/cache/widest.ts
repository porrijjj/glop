/** Finds what decides how wide the columns of a table are, among all its records and not only those on screen. */
import type { Column } from './column.ts';
import type { Fact } from './database.ts';
import type { Gathered } from './gathered.ts';
import { upwards } from './numbers.ts';
import type { Property } from './properties.ts';

/** About as much room as the frame and the icon of a pill take, in characters. */
const AROUND = 4;

const lengthOf = (value: Fact) => String(value).length;
/** After any date there is, so that each takes some room and several take it together. */
const LATEST = 9e15;
/** The earliest takes the most room, since only a date of another year shows its year. */
const earlier = (value: Fact) => LATEST - new Date(value).getTime();

/** How much room each value of a property takes. */
function roomsOf(column: Column, property: Property, gathered: Gathered): readonly number[] {
  const { kind } = property;
  if (kind === 'share') return column.rooms(() => 1); // a bar is always as wide, whatever it says
  if (kind !== 'choice') return column.rooms(kind === 'date' || kind === 'date-time' ? earlier : lengthOf);
  const names = new Map<Fact, number>(gathered.options(property).map(({ id, name }) => [id, name.length]));
  return column.values.map((value) => (names.get(value) ?? 0) + AROUND);
}

/** For the name and each property the item that needs the most room for it. */
export function widestOf(
  items: readonly number[],
  properties: readonly string[],
  gathered: Gathered,
): ReadonlyMap<string, number> {
  const all = upwards(items);
  const widest = properties.map((id): [string, number | undefined] => {
    const property = gathered.property(id);
    if (!property) return [id, undefined];
    const column = gathered.column(id);
    return [id, column.widest(all, roomsOf(column, property, gathered))];
  });
  const found = [['name', gathered.columns.longestName(all)] as const, ...widest];
  return new Map(found.flatMap(([id, item]) => (item === undefined ? [] : [[id, item] as const])));
}
