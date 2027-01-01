/** What the shared files of a project say, in the shapes the rules take. */
import { readShared, type Shared, whyNoGuides, whyNoStatus } from '#backend/files/read.ts';
import { type ExtensionHere, extensionIn, neededBy, typesHere, wantedBy } from './extension-here.ts';
import type { Database } from './database.ts';
import { forPageOf, guidingIn, type InstalledHere } from './for-page.ts';
import { type DrawnPage, iconsFor, iconsIn } from './icons.ts';
import { Kept } from './kept.ts';
import { listProblems } from './list-problems.ts';
import { listsOf, ofProject } from './lists-of.ts';
import { addedBy, type AddedProperties } from './record-properties.ts';
import { usersOf } from './shared-lists.ts';

type User = ReturnType<typeof usersOf>[number];

export type { ExtensionHere };

/** Everything of it that records are made from. */
export interface Setup {
  readonly users: readonly User[];
  /** Those of them who aren't archived, for whatever chooses somebody. */
  readonly team: readonly User[];
  /** The shared files that nobody can read. */
  readonly lost: Shared['lost'];
  /** Where work can stand that somebody moves by hand. */
  readonly statuses: NonNullable<Shared['statuses']>['statuses'];
  /** Set while nobody can read which there are. */
  readonly whyNoStatus: string | undefined;
  /** Those that the project and its extensions add to records. */
  readonly properties: AddedProperties;
  /** Its extensions with types, by their ID, also while nobody can use one of them. */
  readonly withTypes: ReadonlyMap<string, ExtensionHere>;
  /** The validations that it brings itself. Each type in `withTypes` has those for it already. */
  readonly own: ReturnType<typeof neededBy>['own'];
  /** The guides that it brings itself, and those of its extensions. */
  readonly guides: InstalledHere['guides'];
  /** Set while nobody can read which it brings itself. */
  readonly whyNoGuides: string | undefined;
  /** The extension of a record, whatever that says it is. */
  readonly extensionOf: ReturnType<typeof extensionIn>;
  readonly collections: ReturnType<typeof listsOf>['collections'];
  readonly calculations: ReturnType<typeof listsOf>['calculations'];
  /**
   * The IDs of the extensions that come with Glopper, and of those that the project needs and that can be used here.
   * Nothing else on this computer counts in it.
   */
  readonly uses: ReadonlySet<string>;
  /** The extensions of the project that nobody here can use, by their ID, with the reason. */
  readonly without: ReturnType<typeof wantedBy>['without'];
  /** What the other extensions on this computer have for records, for whoever names some of that. */
  readonly unused: ReturnType<typeof wantedBy>['unused'];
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
  /** The same for its tabs, which stand between Details and the stages of a record. */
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
  const { wanted, uses: needed, ...others } = wantedBy(shared.project?.extensions ?? [], installed);
  const { without } = others;
  const uses = new Set([...installed.inEvery, ...needed]);
  const icons = iconsFor(installed, uses);
  const { notices: ofIcons, pages, properties } = iconsIn(shared, { icons, uses, without });
  const own = { properties, choices: shared.properties?.choices ?? [] };
  const { extensions, withTypes, ...brought } = neededBy(wanted, { shared, added: own });
  const { notices: ofProperties, ...added } = addedBy(own, installed, {
    uses,
    without,
    lost: shared.lost,
  });
  const [users, guides] = [usersOf(shared.users), shared.guides?.guides ?? []];
  const { notices: ofPage, ...forPage } = forPageOf(installed, uses, guides);
  const lists = listsOf({ statuses, ...brought.toList, guiding: guidingIn(forPage.guides, installed) }, added);
  return {
    name: shared.project?.name ?? '',
    extensions,
    withTypes,
    own: brought.own,
    uses,
    ...others,
    users,
    team: users.filter(({ archived }) => !archived),
    lost: shared.lost,
    statuses,
    whyNoStatus: whyNoStatus(shared.lost),
    whyNoGuides: whyNoGuides(shared.lost),
    properties: added,
    extensionOf: extensionIn(withTypes, added.whyWithout),
    collections: lists.collections,
    calculations: lists.calculations,
    pages,
    defaultPage: shared.pages?.default_page,
    icons,
    ...forPage,
    notices: [
      ...listProblems(
        { statuses, ...own, guides, users },
        { typesOf: typesHere(withTypes, uses), ofProperties: [...ofProperties, ...ofProject(lists)] },
      ),
      ...brought.own.notices,
      ...ofIcons,
      ...extensions.flatMap(({ problems }) => problems),
      ...ofPage,
    ],
  };
}

/** The same from what the cache has of the shared files. */
export const setupIn = (db: Database, installed: InstalledHere): WholeSetup =>
  setupOf(readShared(Kept.shared(db)).value, installed);
