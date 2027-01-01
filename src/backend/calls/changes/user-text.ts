/** What a user says about themselves, and what an agent follows. Their name and color come from elsewhere. */
import { Refused } from '#backend/cache/refused.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { editUser } from '#backend/files/team.ts';
import { lacksGuide, whyNotLast, whyNotWithout } from '#backend/rules/guided.ts';
import type { User } from '#backend/rules/team.ts';
import { recordCalled } from './changeable.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { valuesWith } from './values-text.ts';

type Values = NonNullable<TakesOf<'set'>['properties']>;

/** Why nobody else gets them. */
export const NO_INSTRUCTIONS = 'Only agent users have instructions';

/** Refuses for any other new record what only a user has. */
export function refuseOfUser({ userType, instructions }: Pick<TakesOf<'add'>, 'userType' | 'instructions'>): void {
  if (userType !== undefined) throw new Refused('Only users have a user type (person or agent)');
  if (instructions !== undefined) throw new Refused(NO_INSTRUCTIONS);
}

interface New {
  readonly id: string;
  readonly name: string;
  readonly userType: User['type'];
}

/** What a new user has for each property. */
export function valuesOfNew(now: Before, { userType, ...itself }: New, said: Values) {
  const { properties: known, guides, whyNoGuides } = now.setup;
  const empty = { text: { properties: withoutValues(known, { type: 'user' }) }, events: [] };
  const { properties } = valuesWith(now, empty, Object.entries(said), { type: 'user', itself });
  refuseWithout(known, { type: 'user', name: itself.name }, { text: { properties }, events: [] });
  if (lacksGuide({ type: userType, properties })) {
    const choices = guides.filter((one) => one.for_everyone !== true);
    throw new Refused(whyNotWithout(itself.name, whyNoGuides, choices));
  }
  return properties;
}

/** Gives the ID of the user, or null when `called` is something else. */
export function setUser(now: Before, called: string, said: Omit<TakesOf<'set'>, 'name' | 'by' | 'info'>, all: Change) {
  const { id, name, type } = recordCalled(now, called);
  const user = userWith(now.setup, id);
  if (type !== 'user' || !user) return null;
  const { description, instructions, properties = {}, ...rest } = said;
  const isAgent = user.type === 'agent';
  if (instructions !== undefined && !isAgent) throw new Refused(NO_INSTRUCTIONS);
  if (Object.values(rest).some((one) => one !== undefined))
    throw new Refused(
      `${name} is a user; only their description${isAgent ? ', instructions,' : ''} and properties can be changed`,
    );
  editUser(all, id, ({ instructions: before, ...text }) => {
    const after = instructions === undefined ? before : instructions;
    const values = valuesWith(now, { text, events: [] }, Object.entries(properties), { type, itself: { id, name } });
    if (!lacksGuide(user) && lacksGuide({ ...user, properties: values.properties }))
      throw new Refused(whyNotLast(name));
    return {
      ...text,
      ...(description !== undefined && { about: description }),
      ...(typeof after === 'string' && { instructions: after }),
      properties: values.properties,
    };
  });
  return id;
}
