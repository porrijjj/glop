/** The tags and the users of a project, in the shapes the rules take. Each is by its name. */
import type { Shared } from '#backend/files/read.ts';
import type { Formats } from '#backend/rules/formats.ts';
import type { User } from '#backend/rules/team.ts';
import { sortKey } from './order.ts';

/** The tag group for every tag without one of its own. */
const NO_GROUP = 'tags';

const byName = <Of extends { readonly name: string }>(all: ReadonlyMap<string, Of>) =>
  Array.from(all, ([id, one]) => Object.assign({ id }, one)).toSorted((a, b) => {
    const [first, second] = [`${sortKey(a.name)} ${a.id}`, `${sortKey(b.name)} ${b.id}`];
    return first < second ? -1 : 1;
  });

/** The project's own icon and name of a tag group, in the shape an extension gives them. */
const groupOf = ({
  id,
  name,
  about,
  icon,
  several,
}: Shared['tags'] extends ReadonlyMap<string, infer Of> ? Of & { readonly id: string } : never) =>
  Object.assign({ id, name, about: about ?? name }, icon === null ? {} : { icon }, several ? { several } : {});

/** Its tags and tag groups, in the shape an extension gives them. */
export function tagsOf(
  groups: Shared['tags'],
): Pick<Formats['tags'], 'tags'> & Required<Pick<Formats['tags'], 'tag_groups'>> {
  const all = byName(groups);
  return {
    tags: all.flatMap(({ id, tags }) =>
      tags.map((tag) => Object.assign({}, tag, id === NO_GROUP ? {} : { group: id })),
    ),
    tag_groups: all.filter(({ id }) => id !== NO_GROUP).map(groupOf),
  };
}

/** Those on the team, or those who left it. */
export const usersOf = (users: Shared['users'], isThere: boolean): User[] =>
  byName(new Map(Array.from(users).filter(([, { deleted }]) => deleted !== isThere))).map(
    ({ id, name, type, about, manager, color }) =>
      Object.assign(
        { id, name, type },
        about === null ? {} : { about },
        manager === null ? {} : { manager },
        color === null ? {} : { color },
      ),
  );
