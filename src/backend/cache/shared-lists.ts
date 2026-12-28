/** The users of a project, in the shape the rules take. Each is by its name. */
import type { Shared } from '#backend/files/read.ts';
import type { User } from '#backend/rules/team.ts';
import { sortKey } from './order.ts';

const byName = <Of extends { readonly name: string }>(all: ReadonlyMap<string, Of>) =>
  Array.from(all, ([id, one]) => Object.assign({ id }, one)).toSorted((a, b) => {
    const [first, second] = [`${sortKey(a.name)} ${a.id}`, `${sortKey(b.name)} ${b.id}`];
    return first < second ? -1 : 1;
  });

/** Everyone who is or was on the team. */
export const usersOf = (users: Shared['users']): User[] =>
  byName(users).map(({ id, name, type, about, instructions, properties, color, deleted }) =>
    Object.assign(
      { id, name, type, properties },
      { ...(about !== null && { about }), ...(instructions !== undefined && { instructions }) },
      { ...(color !== null && { color }), ...(deleted && { archived: true as const }) },
    ),
  );
