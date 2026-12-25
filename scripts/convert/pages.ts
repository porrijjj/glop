/**
 * Converts the pages of a project. An area brought a page of its own. An extension doesn't have to, so the project gets that
 * page as one of its own, with everything where it was.
 */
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

/** The page that glop made for an area. */
const pageOf = ({ extension: { id, name, asset_types: types }, icon }: Area): Page => ({
  id,
  name,
  icon,
  filter: { 'asset-type': types.map((type) => wholeId(id, type.id)) },
  tabs: [
    { id: 'assets', name: 'Assets', icon, data: 'assets', sort: '-at' },
    { id: 'activity', name: 'Activity', icon: 'clock', views: ['timeline'], data: 'activity' },
    { id: 'validations', name: 'Validations', icon: 'check', data: 'validations' },
    { id: 'tools', name: 'Tools', icon: 'wrench', data: 'tools' },
  ],
});

/** `areas` are those of the project. */
function pagesFrom(pages: OldProject['pages'], areas: readonly Area[], people: People, problems: string[]) {
  const ofAreas = new Map(areas.map((area) => [area.extension.id, pageOf(area)]));
  const tabFrom = (tab: OldTab) => {
    const [owner = ''] = (tab.data ?? '').split('.');
    if (ofAreas.has(owner))
      problems.push(
        `dashboard.json: tab ${tab.name} shows ${tab.data}, and the conversion doesn't know how to say that. It has to learn this first`,
      );
    return Object.assign(
      {},
      tab,
      tab.filter && { filter: chosen(tab.filter, people) },
      tab.picked && { picked: chosen(tab.picked, people) },
    );
  };
  // Without a layout of its own, a project had these
  const all = pages.length > 0 ? pages : ['overview', ...Array.from(ofAreas.keys()).toSorted(), 'tasks'];
  return all.map((page) =>
    typeof page === 'string' ? (ofAreas.get(page) ?? page) : Object.assign({}, page, { tabs: page.tabs.map(tabFrom) }),
  ) as Page[];
}

/** `areas` are all that are known here. Only those of its assets are extensions of the project. */
export function addPages({ pages, assets }: OldProject, areas: readonly Area[], people: People, made: New): void {
  const used = new Set(Array.from(assets.values(), ({ said }) => said.area));
  const own = areas.filter(({ extension }) => used.has(extension.id));
  careful('dashboard.json', made.problems, () => {
    const all = pagesFrom(pages, own, people, made.problems);
    made.files.set(places.PAGES, writtenApart(formats.pages, { pages: all }));
  });
}
