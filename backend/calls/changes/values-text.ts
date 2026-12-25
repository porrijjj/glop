/** What somebody says about the properties that a project and its extensions add to a record. */
import { Refused } from '#backend/cache/refused.ts';
import type { Added } from '#backend/cache/record-properties.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Task } from '#backend/files/formats.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { joined } from '#backend/rules/lists.ts';
import { isCalled } from '#backend/rules/names.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type Given, given, valueOf } from './choose.ts';

/** `others` are what somebody could name as well, such as the tag groups of an asset. */
interface For {
  readonly type: string;
  readonly others?: readonly string[];
}

/** One whose extension is missing stays as it is, since nobody here knows what it can be. */
function propertyCalled({ all, whyWithout }: Setup['properties'], called: string, { type, others = [] }: For): Added {
  const known = all.filter(({ types }) => types.includes(type));
  const found = known.find(({ id }) => id === called) ?? known.find((one) => isCalled(called, one));
  const extension = extensionOf(called);
  const why = found ? found.fixed : extension === '' ? undefined : whyWithout(extension);
  if (why !== undefined) throw new Refused(`Cannot change ${found?.name ?? called} until this is fixed: ${why}`);
  if (found) return found;
  const { article = 'a', name = 'record' } = definitions.types.find(({ id }) => id === type) ?? {};
  const names = joined([...others, ...known.map((one) => one.name)]);
  const instead = names === '' ? ', and none are defined' : `. Use ${names}`;
  throw new Refused(`${called} is not a property of ${article} ${name.toLowerCase()}${instead}`, 'properties');
}

/** A value that the record can't have here, so that somebody can only remove it. */
function strayCalled(
  { all, whyWithout }: Setup['properties'],
  called: string,
  values: Task['properties'],
  type: string,
) {
  const { id, types = [] } = all.find((one) => one.id === called || isCalled(called, one)) ?? { id: called };
  const extension = extensionOf(id);
  const isKnown = types.includes(type) || (extension !== '' && whyWithout(extension) !== undefined);
  return Object.hasOwn(values, id) && !isKnown ? id : undefined;
}

/** The values of a record with those that somebody gives it now. */
export function valuesWith(
  { properties }: Pick<Setup, 'properties'>,
  before: Task['properties'],
  said: Iterable<readonly [string, Given]>,
  record: For,
): Task['properties'] {
  const all = new Map(Object.entries(before));
  for (const [called, value] of said) {
    const stray = value === null ? strayCalled(properties, called, before, record.type) : undefined;
    if (stray !== undefined) {
      all.delete(stray);
      continue;
    }
    const property = propertyCalled(properties, called, record);
    const [own] = given(value, property, false);
    if (own === undefined) all.delete(property.id);
    else all.set(property.id, valueOf(property, own));
  }
  return Object.fromEntries(all);
}
