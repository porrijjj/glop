/**
 * The extensions that a project needs and that it can't use: those that it lists and that aren't on this computer, and those
 * that something in it names while it doesn't list them.
 */
import { PROJECT } from '#backend/files/places.ts';
import { isLostIn, readShared, type Shared } from '#backend/files/read.ts';
import { partsOf } from '#backend/rules/filters.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import type { WholeSetup } from './setup.ts';
import type { SavedTab } from './tabs.ts';
import { type AllInstalled, howToFix, type WantedHere } from './wanted.ts';

/** Which extensions something names. */
export const extensionsIn = (names: readonly string[]): string[] => [
  ...new Set(names.filter(isWhole).map(extensionOf)),
];

const ASSET_TYPE = 'asset-type';
/** The IDs of what a tab shows. A value can have a sign of these in it by itself, such as a branch, so only asset types count. */
function namedIn({
  views = [],
  data = '',
  nest = [],
  group = '',
  sort = '',
  filter = {},
  picked = {},
}: Omit<SavedTab, 'icon'>) {
  const { has, not } = partsOf(filter);
  const filters = [...has, ...not, ...Object.entries(picked)];
  const [owner, list] = data.split('.');
  return [
    ...views,
    ...(list === undefined ? [] : [`${owner}/${list}`]),
    ...nest,
    group,
    sort.replace(/^-/u, ''),
    ...filters.map(([property]) => property),
    ...filters.flatMap(([property, choices]) => (property === ASSET_TYPE ? choices : [])),
  ];
}

type Named = readonly (readonly [extension: string, type: string])[];

const named = (type: string, names: readonly string[]): Named => extensionsIn(names).map((id) => [id, type] as const);

/** The extensions that each property, tag group, page and tab of the project names. */
const namedBySettings = ({ properties, tags, pages }: Shared): Named => [
  ...(properties?.properties ?? []).flatMap(({ kind, icon = '' }) => named('property', [kind, icon])),
  ...Array.from(tags.values()).flatMap(({ icon }) => named('tag group', [icon ?? ''])),
  ...(pages?.pages ?? []).flatMap(({ icon = '' }) => named('page', [icon])),
  ...(pages?.pages ?? []).flatMap(({ filter = {}, tabs }) =>
    tabs.flatMap((tab) => named('tab', [tab.icon ?? '', ...namedIn(tab), ...namedIn({ ...tab, filter })])),
  ),
];

type Row = readonly [extension: string, type: string, count: number];

/** How many records of each type name an extension. */
const namedByRecords = (db: Database): Row[] =>
  db.all<[string, string, number]>(
    `select named.value, items.type, count(*) from items, json_each(items.row, '$.extensions') as named
      where items.kind in ('tasks', 'assets') group by named.value, items.type`,
  );

/** What names it. What records do comes before what only the settings of the project do. */
const TYPES = [
  ['asset', 'epic', 'task'],
  ['page', 'tab', 'property', 'tag group'],
];
const MANY: Readonly<Record<string, string>> = { property: 'properties' };
const counted = (type: string, count: number) => `${count} ${count === 1 ? type : (MANY[type] ?? `${type}s`)}`;

/** What names an extension, such as `4 assets, 1 task`. None when nothing does. */
function usedBy(id: string, rows: readonly Row[]): string | undefined {
  const countOf = (type: string) =>
    rows.reduce((sum, [extension, one, count]) => (extension === id && one === type ? sum + count : sum), 0);
  const all = TYPES.map((types) =>
    types.flatMap((type) => {
      const count = countOf(type);
      return count === 0 ? [] : counted(type, count);
    }),
  );
  return all.find((one) => one.length > 0)?.join(', ');
}

export interface Missing extends Pick<WantedHere, 'id' | 'found'> {
  /** The address that the project has for it. */
  readonly from: string | undefined;
  readonly usedBy: string | undefined;
  /** What to do about it in a terminal. */
  readonly fix: string;
}

interface Asked {
  readonly db: Database;
  readonly setup: Pick<WholeSetup, 'uses'>;
}

/** None while nobody can tell what the project lists, or what is on this computer. */
export function missingIn({ db, setup: { uses } }: Asked, { extensions: here, whyUnknown }: AllInstalled): Missing[] {
  const shared = readShared(Kept.shared(db)).value;
  if (whyUnknown !== undefined || isLostIn(shared.lost, PROJECT)) return [];
  const listed = shared.project?.extensions ?? [];
  const rows = [...namedByRecords(db), ...namedBySettings(shared).map(([id, type]): Row => [id, type, 1])];
  const foundOf = (id: string) => here.find((one) => one.id === id);
  const isListed = (id: string) => listed.some((one) => one.id === id);
  const ids = new Set([...listed.map(({ id }) => id), ...rows.map(([id]) => id)]);
  return [...ids]
    .filter((id) => !uses.has(id) && !(isListed(id) && foundOf(id)))
    .toSorted(byCharacter)
    .map((id) => {
      const [found, from] = [foundOf(id), listed.find((one) => one.id === id)?.from];
      return { id, found, from, usedBy: usedBy(id, rows), fix: howToFix(id, found !== undefined, from) };
    });
}
