import type { EventRow } from '#backend/cache/stored.ts';
import type { Now } from '#backend/cache/now.ts';
import { userWith } from '#backend/cache/setup.ts';
import { infoProperties } from '#backend/rules/event-info.ts';
import type { Given } from '#calls/call.ts';
import type { who } from '#calls/shapes/activity.ts';
import type { Mentioned } from './names.ts';

type Who = Given<typeof who>;

/** Those that say how somebody was helped, such as the harness of an agent. */
const NOTED = infoProperties.flatMap(({ id, note }) => (note === undefined ? [] : [{ id, note }]));

/** Only what somebody sent for a person needs a note. An agent did it itself, and nobody knows what a plain name is. */
export function whoIn({ setup }: Now, saved: NonNullable<EventRow['who']>, mentioned: Mentioned): Who {
  const { info = {} } = saved;
  const isPerson = 'user' in saved && userWith(setup, saved.user)?.type === 'person';
  const [note] = isPerson
    ? NOTED.flatMap(({ id, note: words }) => (info[id] === undefined ? [] : words.replace('{}', info[id])))
    : [];
  const known = { info: { ...info }, ...(note !== undefined && { note }) };
  return 'user' in saved ? { user: mentioned.add(saved.user), ...known } : { name: saved.name, ...known };
}

/** Whoever something was given to, as long as they are or were on the team. */
export const whomIn = ({ setup }: Now, id: string | undefined, mentioned: Mentioned): { whom?: string } =>
  id !== undefined && userWith(setup, id) ? { whom: mentioned.add(id) } : {};
