/** Whoever did something, the same wherever that is named. */
import type { Review, Who } from '#calls/shapes/activity.ts';
import { RecordName } from '#page/pieces/record-name.tsx';
import { nameOf, type Shown } from './facts.tsx';

/** Somebody on the team, or only a name. */
export const ByWhom = ({ shown, who }: { shown: Shown; who: Who }) => (
  <RecordName {...('user' in who ? nameOf(shown, who.user) : { name: who.name })} />
);

/** Whoever reviewed something, and whether that is a person or an agent. */
export const ByReviewer = ({ shown, who, userType }: { shown: Shown } & Pick<Review, 'who' | 'userType'>) => (
  <p className="text-1 text-soft">
    Reviewed by <ByWhom shown={shown} who={who} /> ({userType})
  </p>
);

/** What else is known about them, in the order of the properties, and how it was sent. */
export const moreAbout = ({ byId }: Shown, { info, note }: Who) => ({
  ...(note !== undefined && { note }),
  info: byId.setup.properties.flatMap(({ id, name }) => {
    const value = info[id];
    return value === undefined ? [] : [{ id, name, value }];
  }),
});
