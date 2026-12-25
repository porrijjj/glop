/** The pages of a project with their tabs: those of glop, one for each extension with asset types, and the project's own. */
import type { ForAssets } from '#backend/files/for-assets.ts';
import { iconName, type IconName } from '#calls/shapes/icons.ts';
import type { Collection } from './collections.ts';
import { pageProblems, VIEWS } from './setting-problems.ts';
import type { ExtensionHere, WholeSetup } from './setup.ts';
import { meant } from './scope.ts';
import { type SavedTab, type Tab, tabFrom } from './tabs.ts';

interface SavedPage {
  readonly id: string;
  readonly name: string;
  readonly icon?: string;
  /** What all of its tabs are about. */
  readonly filter?: SavedTab['filter'];
  readonly tabs: readonly SavedTab[];
}
export interface Page extends Omit<SavedPage, 'tabs' | 'icon' | 'filter'> {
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
    { ...WORK, id: 'open', name: 'Open work', icon: 'task', filter: OPEN, group: 'status-category', columns: 'all' },
    { ...WORK, id: 'completed', name: 'Completed work', icon: 'passed', filter: OVER },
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
  icon: 'task',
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

/** What it brings to work with isn't known while nobody can use its extension. */
const ofUnknown = (extension: ForAssets): SavedPage => {
  const { tabs, ...page } = ofExtension(extension);
  return { ...page, tabs: tabs.filter(({ id }) => id === 'assets' || id === 'activity') };
};

const ofExtension = ({ id, name }: ForAssets): SavedPage => ({
  id,
  name,
  icon: 'shapes',
  tabs: [
    { id: 'assets', name: 'Assets', icon: 'shapes', data: `${id}.assets`, sort: '-at' },
    { ...LOG, data: `${id}.activity` },
    { id: 'validations', name: 'Validations', icon: 'check', data: `${id}.validations` },
    { id: 'tools', name: 'Tools', icon: 'wrench', data: `${id}.tools` },
  ],
});

const placeOf = (view: string) => (VIEWS.includes(view) ? VIEWS.indexOf(view) : VIEWS.length);

/** The views a tab offers, and the one it starts with. Assets start in the list, to work through them one by one. */
export function viewsOf({ views, filter }: Tab, { types }: Collection): { all: readonly string[]; first: string } {
  const [first] = views ?? [];
  if (views && first !== undefined) return { all: views.toSorted((a, b) => placeOf(a) - placeOf(b)), first };
  if (types.includes('event')) return { all: ['timeline'], first: 'timeline' };
  const own = meant('type', filter.get('type') ?? types);
  return { all: VIEWS, first: own.every((type) => type === 'asset') ? 'list' : 'grid' };
}

/** `isFull` says whether a tab has any records. The notices are what somebody has to correct. */
export function pagesOf(
  { withAssets, without, collections, tasks, team, pages: saved }: WholeSetup,
  isFull: (tab: Tab) => boolean,
): { readonly pages: readonly Page[]; readonly notices: readonly string[] } {
  /** The extension whose records a tab shows is also the one whose words it uses. */
  const tabOf = (tab: SavedTab) => {
    const [owner = ''] = (tab.data ?? '').split('.');
    return tabFrom(tab, withAssets.has(owner) ? owner : '', collections.ids);
  };
  const made = ({ tabs, icon: named, filter, ...page }: SavedPage): Page => {
    const icon = iconName.safeParse(named).data;
    return {
      ...page,
      ...(icon !== undefined && { icon }),
      tabs: tabs.map((tab) => tabOf({ ...tab, filter: { ...filter, ...tab.filter } })),
    };
  };
  const own = (page: SavedPage): Page => {
    const { tabs, ...rest } = made(page);
    return { ...rest, tabs: tabs.filter((tab) => !ONLY_FULL.has(tab.id) || isFull(tab)) };
  };
  /** Nobody knows whether an extension that is missing brings asset types, unless there are assets of it. */
  const pageOf = ({ extension, unknown }: ExtensionHere): Page[] => {
    if (unknown === undefined) return [made(ofExtension(extension))];
    const page = made(ofUnknown(extension));
    return page.tabs.some(isFull) ? [page] : [];
  };
  const hasTasks = tasks.statuses.length > 0;
  const overview = own(OVERVIEW);
  const offered = [
    ...(hasTasks || team.length > 0 || overview.tabs.some(({ id }) => id === 'assets') ? [overview] : []),
    ...[...withAssets.values()].flatMap(pageOf).toSorted((a, b) => (a.id < b.id ? -1 : 1)),
    ...(hasTasks ? [own(TASKS)] : []),
  ];
  const named = (id: string) => offered.find((page) => page.id === id) ?? { id, name: id, tabs: [] };
  const all = saved.length === 0 ? offered : saved.map((page) => (typeof page === 'string' ? named(page) : made(page)));
  const known = new Set([OVERVIEW.id, TASKS.id, ...withAssets.keys(), ...without.keys()]);
  const written = saved.filter((page) => typeof page !== 'string');
  const tabs = written.flatMap((page) => page.tabs.map(tabOf));
  // The filter of a page with the name of the page, to say what is wrong with it once
  const filters = written.flatMap(({ name, filter, tabs: inPage }) =>
    filter
      ? inPage.map((tab) => ({ page: name, tab: tabOf({ id: tab.id, name: tab.name, data: tab.data ?? '', filter }) }))
      : [],
  );
  const notices = pageProblems(saved, { tabs, filters }, { collections, known, without });
  const isKnown = ({ data }: Tab) => data === '' || collections.all.has(data);
  return { pages: all.map((page) => Object.assign({}, page, { tabs: page.tabs.filter(isKnown) })), notices };
}
