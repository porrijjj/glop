/** What somebody says about the properties that a project and its extensions add to a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Added, AddedProperties } from '#backend/cache/record-properties.ts';
import type { Before } from '#backend/calls/does.ts';
import { calledIn } from '#backend/calls/meant.ts';
import type { Task } from '#backend/files/formats.ts';
import { toUse } from '#backend/rules/lists.ts';
import { aRecord } from '#backend/rules/nesting.ts';
import { within } from '#backend/rules/sentence.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type Given, given } from './choose.ts';
import { valueOf } from './value-text.ts';

/** `others` are what somebody could name as well, such as the tag groups of an asset. */
interface For {
  readonly type: string;
  readonly others?: readonly string[];
}

/** One whose extension is missing, or that nobody can read, stays as it is, since nobody here knows what it can be. */
function propertyCalled({ all, whyWithout }: AddedProperties, called: string, { type, others = [] }: For): Added {
  const known = all.filter(({ types }) => types.includes(type));
  const found = calledIn(known, called);
  const why = found ? found.fixed : whyWithout(extensionOf(called));
  if (why !== undefined)
    throw new Refused(within(why, (one) => `Cannot change ${found?.name ?? called} until this is fixed: ${one}`));
  if (found) return found;
  const instead = toUse([...others, ...known.map((one) => one.name)]) || ' (none defined)';
  throw new Refused(`${called} is not a property of ${aRecord(type)}${instead}`, 'properties');
}

/** A value that the record can't have here, so that somebody can only remove it. */
function strayCalled({ all, whyWithout }: AddedProperties, called: string, values: Task['properties'], type: string) {
  const here = all.filter((one) => one.types.includes(type) || Object.hasOwn(values, one.id));
  const { id, types = [] } = calledIn(here, called) ?? { id: called };
  const isKnown = types.includes(type) || whyWithout(extensionOf(id)) !== undefined;
  return Object.hasOwn(values, id) && !isKnown ? id : undefined;
}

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
    if (own[0] === undefined) all.delete(property.id);
    else all.set(property.id, isSeveral ? own : own[0]);
  }
  return Object.fromEntries(all);
}
