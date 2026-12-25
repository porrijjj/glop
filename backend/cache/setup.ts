/** What the shared files of a project say, in the shapes the rules take. */
import { readShared, type Shared } from '#backend/files/read.ts';
import type { Formats } from '#backend/rules/formats.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { besideArea, type ProjectTags } from '#backend/rules/tags.ts';
import { tasksProblems } from '#backend/rules/tasks.ts';
import type { User } from '#backend/rules/team.ts';
import { type Collections, collectionsOf } from './collections.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import { sortKey } from './order.ts';

/** An area with the tags that the project adds to it. */
export interface AreaHere {
  readonly area: Area;
  readonly tags: ProjectTags;
}

/** Everything of it that records are made from. */
export interface Setup {
  readonly team: readonly User[];
  /** Those who were on the team. Nobody can choose them any more. */
  readonly left: readonly User[];
  readonly tasks: Formats['tasks'];
  readonly areas: ReadonlyMap<string, AreaHere>;
  readonly collections: Collections;
}
export interface WholeSetup extends Setup {
  readonly name: string;
  readonly pages: NonNullable<Shared['pages']>['pages'];
  /** What somebody has to correct, one sentence each. */
  readonly notices: readonly string[];
}

/** The tag group for every tag without one of its own. */
const NO_GROUP = 'tags';

const byName = <Of extends { readonly name: string }>(all: ReadonlyMap<string, Of>) =>
  Array.from(all, ([id, one]) => Object.assign({ id }, one)).toSorted((a, b) => {
    const [first, second] = [`${sortKey(a.name)} ${a.id}`, `${sortKey(b.name)} ${b.id}`];
    return first < second ? -1 : 1;
  });

/** The project's own icon and name of a tag group, in the shape an area gives them. */
const groupOf = ({
  id,
  name,
  about,
  icon,
  several,
}: Shared['tags'] extends ReadonlyMap<string, infer Of> ? Of & { readonly id: string } : never) =>
  Object.assign({ id, name, about: about ?? name }, icon === null ? {} : { icon }, several ? { several } : {});

function tagsOf(groups: Shared['tags']): Pick<Formats['tags'], 'tags'> & Required<Pick<Formats['tags'], 'tag_groups'>> {
  const all = byName(groups);
  return {
    tags: all.flatMap(({ id, tags }) =>
      tags.map((tag) => Object.assign({}, tag, id === NO_GROUP ? {} : { group: id })),
    ),
    tag_groups: all.filter(({ id }) => id !== NO_GROUP).map(groupOf),
  };
}

/** Anyone who is or was on the team. */
export const userWith = ({ team, left }: Setup, id: string | undefined): User | undefined =>
  [...team, ...left].find((user) => user.id === id);

const usersOf = (users: Shared['users'], isThere: boolean): User[] =>
  byName(new Map(Array.from(users).filter(([, { deleted }]) => deleted !== isThere))).map(
    ({ id, name, type, about, manager, color }) =>
      Object.assign(
        { id, name, type },
        about === null ? {} : { about },
        manager === null ? {} : { manager },
        color === null ? {} : { color },
      ),
  );

/** `installed` are the areas there are on this computer. */
export function setupOf(shared: Shared, installed: readonly Area[]): WholeSetup {
  const properties = shared.properties?.properties ?? [];
  const tasks: Formats['tasks'] = { format: 2, statuses: shared.statuses?.statuses ?? [], properties };
  const tags = tagsOf(shared.tags);
  const named = (shared.project?.extensions ?? []).map(({ id }) => id);
  // In the order of the project, so that it is the same on every computer
  const areas = named.flatMap((id) => installed.find((area) => area.id === id) ?? []);
  const beside = areas.map((area) => ({ area, ...besideArea(area, tags) }));
  const missing = named.filter((id) => !areas.some((area) => area.id === id));
  return {
    name: shared.project?.name ?? '',
    team: usersOf(shared.users, true),
    left: usersOf(shared.users, false),
    tasks,
    areas: new Map(beside.map(({ area, own }) => [area.id, { area, tags: own }])),
    collections: collectionsOf({ statuses: tasks.statuses, properties, ...tags, areas }),
    pages: shared.pages?.pages ?? [],
    notices: [
      ...tasksProblems(tasks),
      ...beside.flatMap(({ notices }) => notices),
      ...missing.map((id) => `Nobody here knows the area ${id}, so its assets are not shown. Install its extension.`),
    ],
  };
}

/** The same from what the cache has of the shared files. */
export const setupIn = (db: Database, installed: readonly Area[]): WholeSetup =>
  setupOf(readShared(Kept.shared(db)).value, installed);
