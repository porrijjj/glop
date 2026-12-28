/** What somebody says about the properties that a project and its extensions add to a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import type { Task } from '#backend/files/formats.ts';
import { holdsItself } from '#backend/rules/nesting.ts';
import { type Given, given } from './choose.ts';
import { inOrder } from './lines-of-values.ts';
import { type For, propertyCalled, strayCalled } from './property-called.ts';
import { valueOf } from './value-text.ts';

/** The values of a record with those that somebody gives it now. */
export function valuesWith(
  now: Before,
  before: Task['properties'],
  said: Iterable<readonly [string, Given]>,
  record: For,
): Task['properties'] {
  const { properties } = now.setup;
  const all = new Map(Object.entries(before));
  for (const [called, value] of said) {
    const stray = value === null ? strayCalled(properties, called, before, record.type) : undefined;
    if (stray !== undefined) {
      all.delete(stray);
      continue;
    }
    const property = propertyCalled(properties, called, record);
    const isSeveral = property.several?.includes(record.type) === true;
    const own = [...new Set(given(value, property, isSeveral).map((one) => valueOf(now, property, one)))];
    if (property.kind === 'record' && record.itself && own.some((one) => one === record.itself?.id))
      throw new Refused(holdsItself(property.name, record.itself.name));
    const [first = null] = own;
    all.set(property.id, isSeveral && first !== null ? own : first);
  }
  return inOrder(all);
}
