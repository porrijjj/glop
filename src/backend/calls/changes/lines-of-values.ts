/** The line that each property has in the file of a record. Two people who change different ones never touch the same. */
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import type { Task } from '#backend/files/formats.ts';
import { byCharacter } from '#backend/rules/lists.ts';

type Values = Task['properties'];

/** By their IDs. */
export const inOrder = (values: Iterable<readonly [string, Values[string]]>): Values =>
  Object.fromEntries([...values].toSorted(([a], [b]) => byCharacter(a, b)));

/** For a new record, one for all that it can have, without a value. What has a history is only in what happened. */
export const withoutValues = ({ withOwn: all }: AddedProperties, type: string): Values =>
  inOrder(all.flatMap(({ id, from, history }) => (from[type] === 'saved' && !history ? [[id, null] as const] : [])));
