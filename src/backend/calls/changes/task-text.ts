/** What an epic or a task says about itself. */
import { recordNamed, whyUnread } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Task } from '#backend/files/formats.ts';
import type { Given } from './choose.ts';
import { someone } from './signed.ts';
import { valuesWith } from './values-text.ts';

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
  ...new Set(
    named.map((one) => {
      const record = items.record(recordNamed(db, one, [type]));
      if (record.type === undefined) throw new Refused(whyUnread(record));
      return record.id;
    }),
  ),
];

function epicOf(now: Before, { type, name }: Task, named: readonly string[]): string | null {
  const [epic = null, ...others] = idsIn(now, named, 'epic');
  if (epic !== null && type === 'epic') throw new Refused(`${name} is an epic and cannot sit under another epic`);
  if (others.length > 0) throw new Refused('A task can belong to only one epic');
  return epic;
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
    ...(properties && {
      properties: valuesWith(now.setup, text.properties, Object.entries(properties), { type: text.type }),
    }),
  };
}
