/** What the shared files of a project say, in the shapes the rules take. */
import { readShared, type Shared } from '#backend/files/read.ts';
import type { Formats } from '#backend/rules/formats.ts';
import type { User } from '#backend/rules/team.ts';
import { type ExtensionHere, extensionIn, extensionOfWanted } from './extension-here.ts';
import { type Collections, collectionsOf } from './collections.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import { sortKey } from './order.ts';
import { listProblems } from './setting-problems.ts';
import { type InstalledExtension, type Wanted, wantedOf } from './wanted.ts';

export type { ExtensionHere };

/** Everything of it that records are made from. */
export interface Setup {
  readonly team: readonly User[];
  /** Those who were on the team. Nobody can choose them any more. */
  readonly left: readonly User[];
  readonly tasks: Formats['tasks'];
  /** Its extensions with asset types, by their ID, also while nobody can use one of them. */
  readonly withAssets: ReadonlyMap<string, ExtensionHere>;
  /** The extension of an asset type, whatever an asset says there. */
  readonly extensionOf: (type: string) => ExtensionHere;
  readonly collections: Collections;
  /** The IDs of the extensions that the project needs and that can be used here. Nothing else on this computer counts in it. */
  readonly uses: ReadonlySet<string>;
  /** The extensions of the project that nobody here can use, by their ID, with the reason. */
  readonly without: ReadonlyMap<string, string>;
}
export interface WholeSetup extends Setup {
  readonly name: string;
  /** The extensions of the project, with the address of each that has one, and what somebody has to correct first. */
  readonly extensions: readonly (Wanted & { readonly name: string; readonly problems: readonly string[] })[];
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

/** The project's own icon and name of a tag group, in the shape an extension gives them. */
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

/** `installed` are the extensions there are on this computer. */
export function setupOf(shared: Shared, installed: readonly InstalledExtension[]): WholeSetup {
  const properties = shared.properties?.properties ?? [];
  const tasks: Formats['tasks'] = { format: 2, statuses: shared.statuses?.statuses ?? [], properties };
  const tags = tagsOf(shared.tags);
  const wanted = wantedOf(shared.project?.extensions ?? [], installed);
  const beside = wanted.map((one) => {
    const { here, notices = [] } = extensionOfWanted(one, tags) ?? {};
    const { found, why, ...needed } = one;
    const problems = here?.problems ?? (why === undefined ? (found?.problems ?? []) : [why]);
    return { here, notices, extension: Object.assign(needed, { name: found?.name ?? one.id, problems }) };
  });
  const extensions = beside.map(({ extension }) => extension);
  const withAssets = new Map(beside.flatMap(({ here }) => (here ? [[here.extension.id, here] as const] : [])));
  const without = new Map(wanted.flatMap(({ id, why }) => (why === undefined ? [] : [[id, why] as const])));
  return {
    name: shared.project?.name ?? '',
    extensions,
    team: usersOf(shared.users, true),
    left: usersOf(shared.users, false),
    tasks,
    withAssets,
    extensionOf: extensionIn(withAssets),
    collections: collectionsOf({
      statuses: tasks.statuses,
      properties,
      ...tags,
      extensions: Array.from(withAssets.values(), ({ extension }) => extension),
    }),
    uses: new Set(wanted.flatMap(({ id, why }) => (why === undefined ? id : []))),
    without,
    pages: shared.pages?.pages ?? [],
    notices: [
      ...listProblems(
        tasks,
        beside.flatMap(({ notices }) => notices),
      ),
      ...extensions.flatMap(({ problems }) => problems),
    ],
  };
}

/** The same from what the cache has of the shared files. */
export const setupIn = (db: Database, installed: readonly InstalledExtension[]): WholeSetup =>
  setupOf(readShared(Kept.shared(db)).value, installed);
