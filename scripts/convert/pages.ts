/**
 * Converts the pages of a project. Glopper and each area brought pages of their own. Now a project has only the pages
 * it wrote itself, so it gets those it showed, with everything where it was.
 */
import { WORK } from '#backend/files/first-page.ts';
import * as formats from '#backend/files/formats.ts';
import { writtenApart } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { careful } from './careful.ts';
import type { New } from './lists.ts';
import { type People, taskId } from './names.ts';
import type { OldProject } from './old.ts';
import type { Area } from './old-area.ts';

type Page = formats.Pages['pages'][number];
type OldTab = Extract<OldProject['pages'][number], object>['tabs'][number];

/** The properties whose values are records, so a tab names them by their ID. */
const RECORDS: Readonly<Record<string, (id: string, people: People) => string>> = {
  epic: taskId,
  assignee: (id, people) => people.called(id),
  manager: (id, people) => people.called(id),
  'requested-by': (id, people) => people.called(id),
};

function chosen(filter: Readonly<Record<string, unknown>>, people: People) {
  return Object.fromEntries(
    Object.entries(filter).map(([property, value]) => {
      const rename = RECORDS[property];
      const one = (id: unknown) => (typeof id === 'string' && rename ? rename(id, people) : id);
      return [property, Array.isArray(value) ? value.map(one) : one(value)];
    }),
  );
}

const LOG = { id: 'activity', name: 'Activity', icon: 'clock', views: ['timeline'], data: 'activity' };
/** What happened to tasks was a list of its own. */
const OF_TASKS = { type: ['epic', 'task'] };

/** The page about everything. It showed assets and the team only when there were any. */
const overviewOf = ({ assets, team }: OldProject): Page => ({
  id: 'overview',
  name: 'Overview',
  icon: 'house',
  tabs: [
    ...WORK.tabs.filter(({ id }) => id !== LOG.id),
    ...(assets.size > 0
      ? [{ id: 'assets', name: 'Assets', icon: 'shapes', data: 'work', filter: { type: 'asset' }, sort: '-at' }]
      : []),
    ...(team.length > 0
      ? [
          {
            id: 'team',
            name: 'Team',
            icon: 'people',
            data: 'team',
            nest: ['records'],
            views: ['list', 'grid', 'table', 'board'],
            sort: 'name',
          },
        ]
      : []),
    LOG,
  ],
});

const TASKS: Page = {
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
      filter: { 'status-category': 'open' },
    },
    {
      id: 'completed',
      name: 'Completed',
      icon: 'check',
      data: 'tasks',
      filter: { 'status-category': ['done', 'canceled'] },
      sort: '-at',
    },
    { ...LOG, filter: OF_TASKS },
  ],
};

const pageOf = ({ extension: { id, name, asset_types: types }, icon }: Area): Page => ({
  id,
  name,
  icon,
  filter: { 'asset-type': types.map((type) => wholeId(id, type.id)) },
  tabs: [
    { id: 'assets', name: 'Assets', icon, data: 'assets', sort: '-at' },
    LOG,
    { id: 'validations', name: 'Validations', icon: 'check', data: 'validations' },
    { id: 'tools', name: 'Tools', icon: 'wrench', data: 'tools' },
  ],
});

/** `areas` are those of the project. */
function pagesFrom(project: OldProject, areas: readonly Area[], people: People, problems: string[]) {
  const ofAreas = areas.map(pageOf).toSorted((a, b) => (a.id < b.id ? -1 : 1));
  const brought = [overviewOf(project), ...ofAreas, TASKS];
  const tabFrom = ({ data, filter, picked, ...tab }: OldTab) => {
    if (ofAreas.some(({ id }) => data?.startsWith(`${id}.`) === true))
      problems.push(`dashboard.json: tab ${tab.name} shows ${data}, which the converter does not support yet`);
    const isOfTasks = data === 'tasks.activity';
    const said = { ...(isOfTasks && OF_TASKS), ...(filter && chosen(filter, people)) };
    return {
      ...tab,
      ...(data !== undefined && { data: isOfTasks ? LOG.data : data }),
      ...(Object.keys(said).length > 0 && { filter: said }),
      ...(picked && { picked: chosen(picked, people) }),
    };
  };
  // Without a layout of its own, a project had all of these
  if (project.pages.length === 0) return brought;
  return project.pages.flatMap((page) => {
    if (typeof page !== 'string') return Object.assign({}, page, { tabs: page.tabs.map(tabFrom) });
    const found = brought.find(({ id }) => id === page);
    if (!found) problems.push(`dashboard.json: there is no page ${page}, so remove it`);
    return found ?? [];
  }) as Page[];
}

/** `areas` are all that are known here. Only those of its assets are extensions of the project. */
export function addPages(project: OldProject, areas: readonly Area[], people: People, made: New): void {
  const used = new Set(Array.from(project.assets.values(), ({ said }) => said.area));
  const own = areas.filter(({ extension }) => used.has(extension.id));
  careful('dashboard.json', made.problems, () => {
    const all = pagesFrom(project, own, people, made.problems);
    made.files.set(places.PAGES, writtenApart(formats.pages, { pages: all }));
  });
}
