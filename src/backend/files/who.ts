/** Who did something, as the files name them and as the rules do. */
import type { z } from 'zod';
import { infoProperties } from '#backend/rules/event-info.ts';
import type { StagedEvent } from './events.ts';
import { ID } from './ids.ts';
import type { somebody, who } from './pieces.ts';

type Who = z.infer<typeof who>;
type Assigned = Extract<StagedEvent, { what: 'assigned' }>;

/** The rules have one text for a user's ID and for the name of anyone else. */
export const calledOf = (one: z.infer<typeof somebody>) => ('user' in one ? one.user : one.name);
export const whoOf = (one: Who) => ({ by: calledOf(one), ...(one.info && { info: one.info }) });
/** Somebody can write anything there by hand, also the names of other properties of an event. */
export const infoOf = (one?: Pick<Who, 'info'>) =>
  Object.fromEntries(
    infoProperties.flatMap(({ id }) => {
      const said = one?.info?.[id];
      return said === undefined ? [] : [[id, said]];
    }),
  );
/** Who got a step. What else is known about them says only whoever gave it to themselves. */
export const givenTo = ({ to, who: by }: Pick<Assigned, 'to' | 'who'>): Who | undefined =>
  to && by && calledOf(by) === calledOf(to) ? by : (to ?? undefined);
/** The other way round. A saved name is never written like an ID. */
export const whoFrom = ({ by, info }: ReturnType<typeof whoOf>): Who => ({
  ...(ID.test(by) ? { user: by } : { name: by }),
  ...(info && { info }),
});
