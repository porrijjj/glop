/** Whoever did something, the same wherever that is named. */
import type { Who } from '#calls/shapes/activity.ts';
import { RecordName } from '#page/pieces/record-name.tsx';
import type { Shown } from './facts.tsx';
import { signOf } from './named.ts';

/** Somebody on the team, or only a name. */
export function ByWhom({ shown: { byId, names, linkTo }, who }: { shown: Shown; who: Who }) {
  if (!('user' in who)) return <RecordName name={who.name} />;
  const user = names[who.user];
  if (!user) return <RecordName name={who.user} />;
  return <RecordName name={user.name} record={{ id: who.user, href: linkTo(who.user), sign: signOf(byId, user) }} />;
}

/** What else is known about them, in the order of the properties, and how it was sent. */
export const moreAbout = ({ byId }: Shown, { info, note }: Who) => ({
  ...(note !== undefined && { note }),
  info: byId.setup.properties.flatMap(({ id, name }) => {
    const value = info[id];
    return value === undefined ? [] : [{ id, name, value }];
  }),
});
