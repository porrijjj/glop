/** What the shared files of a project say, in the shapes the rules take. */
import { readShared, type Shared, whyNoStatus } from '#backend/files/read.ts';
import { type ExtensionHere, extensionIn, neededBy, wantedBy } from './extension-here.ts';
import type { Database } from './database.ts';
import { forPageOf, type InstalledHere } from './for-page.ts';
import { type DrawnPage, iconsFor, iconsIn } from './icons.ts';
import { Kept } from './kept.ts';
import { listProblems } from './list-problems.ts';
import { listsOf, ofProject } from './lists-of.ts';
import { addedBy, type AddedProperties } from './record-properties.ts';
import { tagsOf, usersOf } from './shared-lists.ts';

type User = ReturnType<typeof usersOf>[number];

export type { ExtensionHere };

/** Everything of it that records are made from. */
export interface Setup {
  readonly users: readonly User[];
  /** Those of them who aren't archived, for whatever chooses somebody. */
  readonly team: readonly User[];
  /** The shared files that nobody can read. */
  readonly lost: Shared['lost'];
  /** Where an epic or a task can stand. */
  readonly statuses: NonNullable<Shared['statuses']>['statuses'];
  /** Set while nobody can read which there are. */
  readonly whyNoStatus: string | undefined;
  /** Those that the project and its extensions add to records. */
  readonly properties: AddedProperties;
  /** Its extensions with asset types, by their ID, also while nobody can use one of them. */
  readonly withAssets: ReadonlyMap<string, ExtensionHere>;
  /** The extension of an asset type, whatever an asset says there. */
  readonly extensionOf: (type: string) => ExtensionHere;
  readonly collections: ReturnType<typeof listsOf>['collections'];
  readonly calculations: ReturnType<typeof listsOf>['calculations'];
  /**
   * The IDs of the extensions that come with Glopper, and of those that the project needs and that can be used here.
   * Nothing else on this computer counts in it.
   */
  readonly uses: ReadonlySet<string>;
  /** The extensions of the project that nobody here can use, by their ID, with the reason. */
  readonly without: ReturnType<typeof wantedBy>['without'];
}
export interface WholeSetup extends Setup {
  readonly name: string;
  /** The extensions of the project, with the address of each that has one, and what somebody has to correct first. */
  readonly extensions: ReturnType<typeof neededBy>['extensions'];
  readonly pages: readonly DrawnPage[];
  /** Where it opens, as its pages say. */
  readonly defaultPage: string | undefined;
  /** Those that its extensions bring. */
  readonly icons: InstalledHere['icons'];
  /** Those that a tab can have, in the order it offers them. */
  readonly views: InstalledHere['views'];
  /** Those that a record can have, in the order they stand in. */
  readonly sections: InstalledHere['sections'];
  /** The same for its tabs, which stand between Details and the stages of an asset. */
  readonly recordTabs: InstalledHere['recordTabs'];
  /** What somebody has to correct, one sentence each. */
  readonly notices: ReturnType<typeof listProblems>;
}

/** Anyone who is or was on the team. */
export const userWith = ({ users }: Pick<Setup, 'users'>, id: string | undefined): User | undefined =>
  users.find((user) => user.id === id);

/** `installed` is what there is on this computer. */
export function setupOf(shared: Shared, installed: InstalledHere): WholeSetup {
  const { statuses } = shared.statuses ?? { statuses: [] };
  const { wanted, without, ...needs } = wantedBy(shared.project?.extensions ?? [], installed);
  const users = usersOf(shared.users);
  const uses = new Set([...installed.own, ...needs.uses]);
  const icons = iconsFor(installed, uses);
  const { notices: ofIcons, pages, properties: own, tags: tagGroups } = iconsIn(shared, { icons, uses, without });
  const tags = tagsOf(tagGroups);
  const { notices, extensions, withAssets } = neededBy(wanted, tags);
  const all = Array.from(withAssets.values(), ({ extension }) => extension);
  const groups = [...tags.tag_groups, ...all.flatMap(({ tag_groups = [] }) => tag_groups)];
  const { notices: ofProperties, ...properties } = addedBy(own, installed, {
    uses,
    without,
    groups,
    lost: shared.lost,
  });
  const { notices: ofPage, ...forPage } = forPageOf(installed, uses);
  const lists = listsOf({ statuses, ...tags, extensions: all }, properties);
  return {
    name: shared.project?.name ?? '',
    extensions,
    withAssets,
    uses,
    without,
    users,
    team: users.filter(({ archived }) => !archived),
    lost: shared.lost,
    statuses,
    whyNoStatus: whyNoStatus(shared.lost),
    properties,
    extensionOf: extensionIn(withAssets, properties.whyWithout),
    collections: lists.collections,
    calculations: lists.calculations,
    pages,
    defaultPage: shared.pages?.default_page,
    icons,
    ...forPage,
    notices: [
      ...listProblems(
        { statuses, properties: own, tags },
        { ofProperties: [...ofProperties, ...ofProject(lists)], ofTags: notices },
      ),
      ...ofIcons,
      ...extensions.flatMap(({ problems }) => problems),
      ...ofPage,
    ],
  };
}

/** The same from what the cache has of the shared files. */
export const setupIn = (db: Database, installed: InstalledHere): WholeSetup =>
  setupOf(readShared(Kept.shared(db)).value, installed);
