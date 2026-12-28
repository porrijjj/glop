/** The line that each property has in the file of a record. Two people who change different ones never touch the same. */
import { OF_GLOPPER } from '#backend/cache/added.ts';
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Task } from '#backend/files/formats.ts';
import { type Saying, valuesOf } from '#backend/files/values.ts';
import { byCharacter, idsOf } from '#backend/rules/lists.ts';

type Values = Task['properties'];

const OWN = idsOf(OF_GLOPPER);

/** By their IDs, and those of Glopper last. */
export const inOrder = (values: Iterable<readonly [string, Values[string]]>): Values =>
  Object.fromEntries([...values].toSorted(([a], [b]) => OWN.indexOf(a) - OWN.indexOf(b) || byCharacter(a, b)));

/** For a new record, one for all that it can have, without a value. What Activity shows is only in what happened. */
export const withoutValues = ({ withOwn: all }: AddedProperties, type: string): Values =>
  inOrder(all.flatMap(({ id, from, activity }) => (from[type] === 'saved' && !activity ? [[id, null] as const] : [])));

interface New {
  readonly type: string;
  readonly name: string;
}

/** Refuses a new record without a value that everyone has to say who adds one. */
export function refuseWithout({ withOwn: all }: AddedProperties, { type, name }: New, saying: Saying): void {
  const values = valuesOf(saying);
  const lacks = all.filter(
    ({ id, from, required }) => required === true && from[type] === 'saved' && values[id] === undefined,
  );
  if (lacks.length > 0)
    throw new Refused(
      lacks.map((one) => ({ page: `Specify ${one.name} for ${name}`, typed: `Specify --${one.id} for ${name}` })),
    );
}
