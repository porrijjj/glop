/** The widest picture in front of the rows of a list. */
import type { Heading } from '#backend/cache/arrange.ts';
import type { Now } from '#backend/cache/now.ts';
import { definitions } from '#backend/rules/definitions.ts';

const faces = new Set(definitions.types.filter(({ picture }) => picture === 'face').map(({ id }) => id));

/** `items` are the records found. A heading that is a record has a picture too. Covers come with the types of files. */
export function widest(now: Now, items: readonly number[], headings: readonly Heading[]): 'face' | 'icon' | null {
  // All records that one property names are of one type, and so are users wherever a list has them
  const heads = new Map(
    headings.flatMap(({ value, item }) => (value && item !== undefined ? [[value.property, item]] : [])),
  );
  const some = [...items.slice(0, 1), ...heads.values()];
  if (some.length === 0) return null;
  return some.some((item) => faces.has(now.items.record(item).type ?? '')) ? 'face' : 'icon';
}
