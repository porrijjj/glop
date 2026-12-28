/** What decides how much room the columns of a list need. */
import type { Heading } from '#backend/cache/arrange.ts';
import type { Columns } from '#backend/cache/columns.ts';
import type { Now } from '#backend/cache/now.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Mentioned } from './names.ts';
import { type Value, valueOf } from './row.ts';

const faces = new Set(definitions.types.filter(({ picture }) => picture === 'face').map(({ id }) => id));

/** The widest picture in front of the rows. `items` are the records found. A heading that is a record has a picture too. */
export function widest(
  now: Now,
  items: readonly number[],
  headings: readonly Heading[],
  hasCover: Columns['hasCover'],
): 'cover' | 'face' | 'icon' | null {
  // All records that one property names are of one type, and so are users wherever a list has them
  const heads = new Map(
    headings.flatMap(({ value, item }) => (value && item !== undefined ? [[value.property, item]] : [])),
  );
  if (items.some(hasCover) || [...heads.values()].some(hasCover)) return 'cover';
  const some = [...items.slice(0, 1), ...heads.values()];
  if (some.length === 0) return null;
  return some.some((item) => faces.has(now.items.record(item).type ?? '')) ? 'face' : 'icon';
}

/** The value itself, for each column that says which record needs the most room. */
export function widestValues(
  { items, setup }: Now,
  columns: ReadonlyMap<string, number>,
  mentioned: Mentioned,
): Record<string, Value> {
  const values = Array.from(columns, ([id, item]): [string, Value | undefined] => {
    const found = items.record(item);
    const property = setup.collections.properties.find((one) => one.id === id);
    if (!property || id === 'name') return [id, found.name];
    const all = items.facts(item);
    const facts = all.get(id) ?? [];
    if (property.kind === 'choice') for (const choice of facts) mentioned.add(String(choice));
    return [id, valueOf(property, facts, all)];
  });
  return Object.fromEntries(values.flatMap(([id, value]) => (value === undefined ? [] : [[id, value]])));
}
