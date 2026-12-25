/** The pages of a project with their tabs: those of glop, one for each area, and the project's own. */
import type { SavedArea } from '#backend/files/area.ts';
import { iconName, type IconName, noIcon } from '#calls/shapes/icons.ts';
import type { Collection, Collections } from './collections.ts';
import type { WholeSetup } from './setup.ts';
import { meant } from './scope.ts';
import { type SavedTab, type Tab, tabFrom } from './tabs.ts';

interface SavedPage {
  readonly id: string;
  readonly name: string;
  readonly icon?: string;
  readonly tabs: readonly SavedTab[];
}
export interface Page extends Omit<SavedPage, 'tabs' | 'icon'> {
  readonly icon?: IconName;
  /** None on a page that nobody brings any more. */
  readonly tabs: readonly Tab[];
}

const OPEN = { 'status-category': 'open' };
const OVER = { 'status-category': ['done', 'canceled'] };
const LOG = { name: 'Activity', id: 'activity', icon: 'clock', views: ['timeline'] };
const WORK = { data: 'work', nest: ['records'], views: ['grid', 'list', 'table', 'board'], sort: '-at' };

const OVERVIEW: SavedPage = {
  id: 'overview',
  name: 'Overview',
  icon: 'house',
  tabs: [
    { ...WORK, id: 'open', name: 'Open work', icon: 'board', filter: OPEN, group: 'status-category', columns: 'all' },
    { ...WORK, id: 'completed', name: 'Completed work', icon: 'check', filter: OVER },
    { id: 'assets', name: 'Assets', icon: 'shapes', data: 'work', filter: { type: 'asset' }, sort: '-at' },
    {
      id: 'team',
      name: 'Team',
      icon: 'people',
      data: 'team',
      nest: ['records'],
      views: ['list', 'grid', 'table', 'board'],
      sort: 'name',
    },
    { ...LOG, data: 'activity' },
  ],
};

const TASKS: SavedPage = {
  id: 'tasks',
  name: 'Tasks',
  icon: 'board',
  tabs: [
    {
      id: 'board',
      name: 'Board',
      icon: 'board',
      data: 'tasks',
      views: ['board', 'list', 'grid', 'table'],
      group: 'status',
      columns: 'all',
      filter: OPEN,
    },
    { id: 'completed', name: 'Completed', icon: 'check', data: 'tasks', filter: OVER, sort: '-at' },
    { ...LOG, data: 'tasks.activity' },
  ],
};

/** Those of glop that are only there while there is something in them. */
const ONLY_FULL = new Set(['completed', 'assets', 'team']);

const ofArea = ({ id, name, icon }: SavedArea): SavedPage => ({
  id,
  name,
  icon,
  tabs: [
    { id: 'assets', name: 'Assets', icon, data: `${id}.assets`, sort: '-at' },
    { ...LOG, data: `${id}.activity` },
    { id: 'validations', name: 'Validations', icon: 'check', data: `${id}.validations` },
    { id: 'tools', name: 'Tools', icon: 'wrench', data: `${id}.tools` },
  ],
});

/** The views in the order they are always offered. An extension's own come after them. */
const VIEWS = ['list', 'grid', 'table', 'board'];
const placeOf = (view: string) => (VIEWS.includes(view) ? VIEWS.indexOf(view) : VIEWS.length);

/** The views a tab offers, and the one it starts with. Assets start in the list, to work through them one by one. */
export function viewsOf({ views, filter }: Tab, { types }: Collection): { all: readonly string[]; first: string } {
  const [first] = views ?? [];
  if (views && first !== undefined) return { all: views.toSorted((a, b) => placeOf(a) - placeOf(b)), first };
  if (types.includes('event')) return { all: ['timeline'], first: 'timeline' };
  const own = meant('type', filter.get('type') ?? types);
  return { all: VIEWS, first: own.every((type) => type === 'asset') ? 'list' : 'grid' };
}

const unknownIcon = (place: string, icon: string | undefined): string[] =>
  icon === undefined || iconName.safeParse(icon).success ? [] : [`${place}: ${noIcon(icon)}`];

/** The names on the project's own pages that no icon has. A page or a tab with one shows as if it named none. */
const iconProblems = (pages: readonly SavedPage[]): string[] =>
  pages.flatMap(({ name, icon, tabs }) => [
    ...unknownIcon(`Page ${name}`, icon),
    ...tabs.flatMap((tab) => unknownIcon(`Tab ${tab.name}`, tab.icon)),
  ]);

/** What a tab was given that means nothing here. */
function problemsOf({ name, data, group, columns }: Tab, { all }: Collections): string[] {
  const collection = all.get(data);
  if (!collection)
    return data === '' ? [] : [`Tab ${name} shows ${data}, which nobody here has. Install its extension.`];
  const by = collection.properties.find(({ id }) => id === group);
  const unknown =
    typeof columns === 'object' && by ? columns.filter((id) => !(by.choices ?? []).some((one) => one.id === id)) : [];
  return unknown.map((id) => `Tab ${name} asks for column ${id}, which ${by?.name ?? ''} does not have.`);
}

/** `isFull` says whether a tab has any records. The notices are what somebody has to correct. */
export function pagesOf(
  { areas, collections, tasks, team, pages: saved }: WholeSetup,
  isFull: (tab: Tab) => boolean,
): { readonly pages: readonly Page[]; readonly notices: readonly string[] } {
  /** The area whose records a tab shows is also the one whose words it uses. */
  const tabOf = (tab: SavedTab) => {
    const [owner = ''] = (tab.data ?? '').split('.');
    return tabFrom(tab, areas.has(owner) ? owner : '', collections.ids);
  };
  const made = ({ tabs, icon: named, ...page }: SavedPage): Page => {
    const icon = iconName.safeParse(named).data;
    return { ...page, ...(icon !== undefined && { icon }), tabs: tabs.map(tabOf) };
  };
  const own = (page: SavedPage): Page => {
    const { tabs, ...rest } = made(page);
    return { ...rest, tabs: tabs.filter((tab) => !ONLY_FULL.has(tab.id) || isFull(tab)) };
  };
  const hasTasks = tasks.statuses.length > 0;
  const overview = own(OVERVIEW);
  const offered = [
    ...(hasTasks || team.length > 0 || overview.tabs.some(({ id }) => id === 'assets') ? [overview] : []),
    ...Array.from(areas.values(), ({ area }) => made(ofArea(area))).toSorted((a, b) => (a.id < b.id ? -1 : 1)),
    ...(hasTasks ? [own(TASKS)] : []),
  ];
  const named = (id: string) => offered.find((page) => page.id === id) ?? { id, name: id, tabs: [] };
  const all = saved.length === 0 ? offered : saved.map((page) => (typeof page === 'string' ? named(page) : made(page)));
  const notices = [
    ...iconProblems(saved.filter((page) => typeof page !== 'string')),
    ...all.flatMap(({ tabs }) => tabs).flatMap((tab) => problemsOf(tab, collections)),
  ];
  const isKnown = ({ data }: Tab) => data === '' || collections.all.has(data);
  return { pages: all.map((page) => Object.assign({}, page, { tabs: page.tabs.filter(isKnown) })), notices };
}
