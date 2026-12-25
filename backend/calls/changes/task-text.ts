/** What an epic or a task says about itself. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Task } from '#backend/files/formats.ts';
import { choose, type Given, given, valueOf } from './choose.ts';
import { someone } from './signed.ts';

export interface Said {
  readonly rename?: string | undefined;
  readonly description?: string | null | undefined;
  readonly epics?: readonly string[] | undefined;
  readonly mentions?: readonly string[] | undefined;
  readonly branch?: string | null | undefined;
  readonly pullRequest?: string | null | undefined;
  readonly properties?: Readonly<Record<string, Given>> | undefined;
  readonly requestedBy?: string | undefined;
}

/** The IDs of records that somebody names. */
export const idsIn = ({ db, items }: Now, named: readonly string[], type: string): string[] => [
  ...new Set(named.map((one) => items.record(recordNamed(db, one, [type])).id)),
];

function epicOf(now: Before, { type, name }: Task, named: readonly string[]): string | null {
  const [epic = null, ...others] = idsIn(now, named, 'epic');
  if (epic !== null && type === 'epic') throw new Refused(`${name} is an epic, which can't be in another one`);
  if (others.length > 0) throw new Refused('A task can be in only one epic');
  return epic;
}

function propertiesOf({ setup }: Now, before: Task['properties'], said: Readonly<Record<string, Given>>) {
  const { properties: known = [] } = setup.tasks;
  const all = new Map(Object.entries(before));
  for (const [called, value] of Object.entries(said)) {
    const property = choose(known, called, 'a property of this project', 'properties');
    const [own] = given(value, property, false);
    if (own === undefined) all.delete(property.id);
    else all.set(property.id, valueOf(property, own));
  }
  return Object.fromEntries(all);
}

/** The same with what somebody says about it now. */
export function taskWith(now: Before, text: Task, said: Said): Task {
  const { rename, description, epics, mentions, branch, pullRequest, properties, requestedBy } = said;
  return {
    ...text,
    ...(rename !== undefined && { name: rename }),
    ...(description !== undefined && { about: description }),
    ...(requestedBy !== undefined && { requested_by: someone(now, requestedBy) }),
    ...(epics && { epic: epicOf(now, text, epics) }),
    ...(branch !== undefined && { branch }),
    ...(pullRequest !== undefined && { pull_request: pullRequest }),
    ...(mentions && { mentions: idsIn(now, mentions, 'asset') }),
    ...(properties && { properties: propertiesOf(now, text.properties, properties) }),
  };
}
