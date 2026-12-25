import type { EventRow } from '#backend/cache/stored.ts';
import type { Now } from '#backend/cache/now.ts';
import { userWith } from '#backend/cache/setup.ts';
import { definitions } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { who } from '#calls/shapes/activity.ts';
import type { Mentioned } from './names.ts';

type Who = Given<typeof who>;

/** Those that say how somebody was helped, such as the app that an agent ran in. */
const NOTED = definitions.calculated.flatMap(({ id, note }) => (note === undefined ? [] : [{ id, note }]));

/** What an agent does as itself needs no note. */
export function whoIn({ setup }: Now, saved: NonNullable<EventRow['who']>, mentioned: Mentioned): Who {
  const { info = {} } = saved;
  const isAgent = 'user' in saved && userWith(setup, saved.user)?.type === 'agent';
  const [note] = isAgent
    ? []
    : NOTED.flatMap(({ id, note: words }) => (info[id] === undefined ? [] : words.replace('{}', info[id])));
  const known = { info: { ...info }, ...(note !== undefined && { note }) };
  return 'user' in saved ? { user: mentioned.add(saved.user), ...known } : { name: saved.name, ...known };
}
