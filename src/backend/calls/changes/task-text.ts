/** What an epic or a task says about itself. */
import type { Before } from '#backend/calls/does.ts';
import type { Task } from '#backend/files/formats.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { BROUGHT } from '#backend/rules/definitions.ts';
import { workTypes } from '#backend/rules/work.ts';
import { idsIn, type Said } from './said.ts';
import { type Sets, valuesWith } from './values-text.ts';

/** The same with what somebody says about it now, and what happens to it with that. */
export function taskWith(
  now: Before,
  { text, events }: Pick<SavedTask, 'text' | 'events'>,
  said: Said,
  id?: string,
): { readonly text: Task; readonly sets: Sets } {
  const { rename, description, mentions, properties = {} } = said;
  const { sets, ...values } = valuesWith(now, { text, events }, Object.entries(properties), {
    type: text.type,
    withoutSteps: true,
    itself: { id, name: text.name },
  });
  return {
    text: {
      ...text,
      ...(rename !== undefined && { name: rename }),
      ...(description !== undefined && { about: description }),
      ...(mentions && { mentions: idsIn(now, mentions, ...workTypes, BROUGHT) }),
      ...(Object.keys(properties).length > 0 && values),
    },
    sets,
  };
}
