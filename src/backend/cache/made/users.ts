/** What the cache keeps of users. */
import type { Item, Own } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { valuesOf } from '#backend/files/values.ts';
import { guideProblem } from '#backend/rules/guided.ts';
import { pictureOf } from './picture.ts';
import { addedFacts, addedWords, parentsOf, refersOf } from './property-facts.ts';
import { valuesProblems } from './property-problems.ts';

type User = Setup['users'][number];

/** What it also keeps of a validation or a tool. */
export const itemOf = (id: string, name: string, ...says: readonly (string | undefined)[]) => ({
  id,
  record: id,
  name,
  order: sortKey(name),
  words: [name, ...says.filter((one) => one !== undefined)],
});

/** Other records can name such a one, and it has no property that names any. */
export const namedOnly = (name: string): Own => ({ name, row: {}, names: {} });

const USER = { type: 'user' };

function userItem(user: User, setup: Setup): Item {
  const { id, name, about, instructions, properties = {} } = user;
  const values = valuesOf({ text: { properties }, events: [] });
  const refers = refersOf(values, USER, setup, [about, instructions]);
  const problems = [
    ...guideProblem(user),
    ...valuesProblems({ text: { properties }, events: [] }, USER, setup.properties),
  ];
  return Object.assign(itemOf(id, name, about, instructions, ...addedWords(values, USER, setup)), {
    kind: 'team' as const,
    type: 'user',
    facts: { ...addedFacts(values, USER, setup), 'user-type': user.type },
    row: { ...(about !== undefined && { about }), face: pictureOf(user), ...(problems.length > 0 && { problems }) },
    own: {
      name,
      row: user.archived ? { archived: true } : {},
      names: parentsOf(values, USER, setup),
      ...(refers.length > 0 && { refers }),
    },
  });
}

/** Everyone who is or was on the team. */
export const userItems = (setup: Setup): Item[] => setup.users.map((user) => userItem(user, setup));
