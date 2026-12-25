/** The words of an event that name somebody. */
import type { Event, Who } from '#calls/shapes/activity.ts';
import { RecordName } from '#page/pieces/record-name.tsx';
import type { Shown } from './facts.tsx';
import { signOf } from './named.ts';

/** What happened. Whoever something was given to is named at its end. */
export function What({ shown: { byId, names, linkTo }, event: { says, whom } }: { shown: Shown; event: Event }) {
  const user = whom === undefined ? undefined : names[whom];
  if (whom === undefined || !user || !says.endsWith(user.name)) return says;
  return (
    <>
      {says.slice(0, -user.name.length)}
      <RecordName name={user.name} record={{ id: whom, href: linkTo(whom), sign: signOf(byId, user) }} />
    </>
  );
}

/** Somebody on the team, or only a name. */
export function ByWhom({ shown: { byId, names, linkTo }, who }: { shown: Shown; who: Who }) {
  if (!('user' in who)) return <RecordName name={who.name} />;
  const user = names[who.user];
  if (!user) return <RecordName name={who.user} />;
  return <RecordName name={user.name} record={{ id: who.user, href: linkTo(who.user), sign: signOf(byId, user) }} />;
}

/** What else is known about who did it, in the order of the properties. */
export const infoOf = ({ byId }: Shown, { info }: Who) =>
  byId.setup.properties.flatMap(({ id, name }) => {
    const value = info[id];
    return value === undefined ? [] : [{ id, name, value }];
  });
