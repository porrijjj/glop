/** What an epic or a task says about itself. */
import type { Before } from '#backend/calls/does.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Task } from '#backend/files/formats.ts';
import { idsIn, type Said } from './said.ts';
import { someone } from './signed.ts';
import { valuesWith } from './values-text.ts';

function epicOf(now: Before, { type, name }: Task, named: readonly string[]): string | null {
  const [epic = null, ...others] = idsIn(now, named, 'epic');
  if (epic !== null && type === 'epic') throw new Refused(`${name} is an epic and cannot sit under another epic`);
  if (others.length > 0) throw new Refused('A task can belong to only one epic');
  return epic;
}

/** The same with what somebody says about it now. */
export function taskWith(now: Before, text: Task, said: Said, id?: string): Task {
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
      properties: valuesWith(now, text.properties, Object.entries(properties), {
        type: text.type,
        itself: { id, name: text.name },
      }),
    }),
  };
}
