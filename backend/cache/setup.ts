/** What the shared files of a project say, in the shapes the rules take. */
import type { InstalledArea, SavedArea } from '#backend/files/area.ts';
import { readShared, type Shared } from '#backend/files/read.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { besideArea, type ProjectTags } from '#backend/rules/tags.ts';
import { tasksProblems } from '#backend/rules/tasks.ts';
import type { User } from '#backend/rules/team.ts';
import { type Collections, collectionsOf } from './collections.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import { sortKey } from './order.ts';

/** An area with the tags that the project adds to it. */
export interface AreaHere {
  readonly area: SavedArea;
  readonly tags: ProjectTags;
  /** Why nobody can change its assets, one sentence each. */
  readonly problems: readonly string[];
}

/** Everything of it that records are made from. */
export interface Setup {
  readonly team: readonly User[];
  /** Those who were on the team. Nobody can choose them any more. */
  readonly left: readonly User[];
  readonly tasks: Formats['tasks'];
  readonly areas: ReadonlyMap<string, AreaHere>;
  readonly collections: Collections;
  /** The areas nobody can read, one sentence each. */
  readonly unreadable: readonly string[];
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

const whyFixed =
  ({ name }: SavedArea) =>
  (why: string) =>
    `Nobody can change an asset of ${name} until this is corrected: ${why}`;

/** One without an ID could be any that is missing. */
const unreadableIn = (installed: readonly InstalledArea[], missing: readonly string[]): string[] =>
  installed.flatMap(({ place, id, area, problems }) => {
    if (area || (id === undefined ? missing.length === 0 : !missing.includes(id))) return [];
    const [whose, whos] = id === undefined ? ['an area', 'the'] : [`the area ${id}`, 'its'];
    return `Nobody can read ${whose}, so ${whos} assets are not shown. Correct ${place}: ${problems.join('\n')}`;
  });

/** `installed` are the areas there are on this computer. */
export function setupOf(shared: Shared, installed: readonly InstalledArea[]): WholeSetup {
  const properties = shared.properties?.properties ?? [];
  const tasks: Formats['tasks'] = { format: 2, statuses: shared.statuses?.statuses ?? [], properties };
  const tags = tagsOf(shared.tags);
  const named = (shared.project?.extensions ?? []).map(({ id }) => id);
  // In the order of the project, so that it is the same on every computer
  const beside = named.flatMap((id) => {
    const { area, problems = [] } = installed.find((one) => one.id === id) ?? {};
    return area ? [Object.assign(besideArea(area, tags), { area, problems: problems.map(whyFixed(area)) })] : [];
  });
  const areas = beside.map(({ area }) => area);
  const missing = named.filter((id) => !areas.some((area) => area.id === id));
  const unknown = missing.filter((id) => !installed.some((one) => one.id === id));
  const unreadable = unreadableIn(installed, missing);
  return {
    name: shared.project?.name ?? '',
    team: usersOf(shared.users, true),
    left: usersOf(shared.users, false),
    tasks,
    areas: new Map(beside.map(({ area, own, problems }) => [area.id, { area, tags: own, problems }])),
    collections: collectionsOf({ statuses: tasks.statuses, properties, ...tags, areas }),
    unreadable,
    pages: shared.pages?.pages ?? [],
    notices: [
      ...tasksProblems(tasks),
      ...beside.flatMap(({ problems, notices }) => problems.concat(notices)),
      ...unreadable,
      ...unknown.map((id) => `Nobody here knows the area ${id}, so its assets are not shown. Install its extension.`),
    ],
  };
}

/** The same from what the cache has of the shared files. */
export const setupIn = (db: Database, installed: readonly InstalledArea[]): WholeSetup =>
  setupOf(readShared(Kept.shared(db)).value, installed);
