/** What somebody says about the properties of a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import type { Task } from '#backend/files/formats.ts';
import { type Saying, setIn, valuesOf } from '#backend/files/values.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { holdsItself } from '#backend/rules/nesting.ts';
import { type Given, given } from './choose.ts';
import { inOrder } from './lines-of-values.ts';
import { type For, propertyCalled, strayCalled } from './property-called.ts';
import { valueOf } from './value-text.ts';

type Values = Task['properties'];
/** What happens to a record. */
export type Sets = readonly { readonly what: 'set'; readonly property: string; readonly value: Values[string] }[];
interface Said {
  /** What its file says then. */
  readonly properties: Values;
  readonly sets: Sets;
}

/**
 * The values of a record with those that somebody gives it now. Once one was saved as something that happened, every later one
 * is too, or that would still count more.
 */
export function valuesWith(now: Before, saved: Saying, said: Iterable<readonly [string, Given]>, record: For): Said {
  const { properties } = now.setup;
  const [before, happened] = [valuesOf(saved), setIn(saved)];
  const all = new Map(Object.entries(saved.text.properties));
  const sets = new Map<string, Sets[number]>();
  const happens = (property: string, value: Values[string]) => {
    if (JSON.stringify(before[property] ?? null) === JSON.stringify(value)) sets.delete(property);
    else sets.set(property, { what: 'set', property, value });
  };
  for (const [called, value] of said) {
    const stray =
      value === null ? strayCalled(properties, called, { ...saved.text.properties, ...before }, record) : undefined;
    if (stray !== undefined) {
      all.delete(stray);
      if (Object.hasOwn(happened, stray)) happens(stray, null);
      continue;
    }
    const property = propertyCalled(properties, called, record);
    const isSeveral = property.several?.includes(record.type) === true;
    // A choice of an extension that isn't here stays as it is, since nobody knows what it can be
    const isAway = (one: string | number) =>
      property.grows === true &&
      [before[property.id] ?? []].flat().includes(one) &&
      properties.whyWithout(extensionOf(String(one))) !== undefined;
    const own = [
      ...new Set(given(value, property, isSeveral).map((one) => (isAway(one) ? one : valueOf(now, property, one)))),
    ];
    if (['record', 'user'].includes(property.kind) && record.itself && own.some((one) => one === record.itself?.id))
      throw new Refused(holdsItself(property.name, record.itself.name));
    const [first = null] = own;
    const after = isSeveral && first !== null ? own : first;
    if (property.activity === true || Object.hasOwn(happened, property.id)) happens(property.id, after);
    else all.set(property.id, after);
  }
  return { properties: inOrder(all), sets: [...sets.values()] };
}
