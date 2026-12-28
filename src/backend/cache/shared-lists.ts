/** The tags and the users of a project, in the shapes the rules take. Each is by its name. */
import type { Shared } from '#backend/files/read.ts';
import type { DrawnTagGroup } from './icons.ts';
import type { Tag, TagGroup } from '#backend/rules/shapes.ts';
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
const groupOf = ({ id, name, about, icon, several }: DrawnTagGroup & { readonly id: string }) =>
  Object.assign({ id, name, about: about ?? name }, icon === undefined ? {} : { icon }, several ? { several } : {});

/** Its tags and tag groups, in the shape an extension gives them. */
export function tagsOf(groups: ReadonlyMap<string, DrawnTagGroup>): { tags: Tag[]; tag_groups: TagGroup[] } {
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
    ({ id, name, type, about, instructions, manager, color }) =>
      Object.assign(
        { id, name, type },
        { ...(about !== null && { about }), ...(instructions !== undefined && { instructions }) },
        manager === null ? {} : { manager },
        color === null ? {} : { color },
      ),
  );
