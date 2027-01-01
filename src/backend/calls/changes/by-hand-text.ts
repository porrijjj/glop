/** What work says about itself that somebody moves by hand. */
import type { Before } from '#backend/calls/does.ts';
import type { ByHandWork } from '#backend/files/formats.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import type { Said } from './said.ts';
import { type Sets, valuesWith } from './values-text.ts';

/** The same with what somebody says about it now, and what happens to it with that. */
export function byHandWith(
  now: Before,
  { text, events }: Pick<SavedByHand, 'text' | 'events'>,
  said: Said,
  id?: string,
): { readonly text: ByHandWork; readonly sets: Sets } {
  const { rename, description, properties = {} } = said;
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
      ...(Object.keys(properties).length > 0 && values),
    },
    sets,
  };
}
