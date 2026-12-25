/** What is wrong with the settings of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { PAGES, PROPERTIES, STATUSES, TAGS } from '#backend/files/places.ts';
import type { Formats } from '#backend/rules/formats.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { tasksProblems } from '#backend/rules/tasks.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { iconName, noIcon } from '#calls/shapes/icons.ts';
import type { Collections } from './collections.ts';
import type { Property } from './properties.ts';
import { meant } from './scope.ts';
import type { Tab } from './tabs.ts';

const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

/** Of the lists for tasks, and with the notices about tags of the project that an extension already has. */
export const listProblems = (tasks: Formats['tasks'], ofTags: readonly string[]): string[] => [
  ...inFile(STATUSES, duplicates(tasks.statuses, 'status')),
  ...inFile(PROPERTIES, tasksProblems({ ...tasks, statuses: [] })),
  ...inFile(TAGS, ofTags),
];

/** The views in the order they are always offered. An extension's own come after them. */
export const VIEWS: readonly string[] = ['list', 'grid', 'table', 'board'];
const EVERY_VIEW = [...VIEWS, 'timeline'];

interface Saved {
  readonly name: string;
  readonly icon?: string;
  readonly tabs: readonly { readonly name: string; readonly icon?: string }[];
}

const unknownIcon = (place: string, icon: string | undefined): string[] =>
  icon === undefined || iconName.safeParse(icon).success ? [] : [`${place}: ${noIcon(icon)}`];

/** A page or a tab with a name that no icon has shows as if it named none. */
const iconProblems = ({ name, icon, tabs }: Saved): string[] => [
  ...unknownIcon(`Page ${name}`, icon),
  ...tabs.flatMap((tab) => unknownIcon(`Tab ${tab.name}`, tab.icon)),
];

/** The choices of a property that it doesn't have. An empty one is for having none. */
function unknownChoices({ id, name, choices }: Property, named: readonly string[]): string[] {
  if (choices === undefined) return [];
  const known = new Set(['', ...choices.map((one) => one.id)]);
  return meant(id, named)
    .filter((one) => !known.has(one))
    .map((one) => `names ${one}, which ${name} does not have`);
}

interface Around {
  readonly collections: Collections;
  /** The pages that glop and the extensions bring, also those that nobody can use here. */
  readonly known: ReadonlySet<string>;
  /** The extensions that nobody can use here. Which ones is said already, so nothing of theirs is missing as well. */
  readonly without: Pick<ReadonlySet<string>, 'has'>;
}

/** What a tab was given that means nothing here. */
function problemsOf(tab: Tab, { collections: { all }, without }: Around): string[] {
  const { data, views = [], group, splits, sort, columns, filter, picked } = tab;
  const collection = all.get(data);
  if (!collection) return data === '' ? [] : [`shows ${data}, which is not available here. Install its extension`];
  const properties = [...collection.properties, collection.order];
  const property = (id: string) => properties.find((one) => one.id === id);
  const named = [group, sort?.by, ...splits, ...filter.keys(), ...picked.keys()].filter((id) => id !== undefined);
  const by = group === undefined ? undefined : property(group);
  const chosen = [...filter, ...picked, ...(by && typeof columns === 'object' ? [[by.id, columns] as const] : [])];
  return [
    ...views
      .filter((view) => !view.includes('.') && !EVERY_VIEW.includes(view))
      .map((view) => `uses unknown view ${view}. Use ${EVERY_VIEW.join(', ')}`),
    ...[...new Set(named)].filter((id) => !property(id)).map((id) => `names ${id}, which its records don't have`),
    ...chosen.flatMap(([id, choices]) => {
      const one = property(id);
      const usable = choices.filter((choice) => !without.has(extensionOf(choice)));
      return one ? unknownChoices(one, usable) : [];
    }),
  ];
}

interface Written {
  readonly tabs: readonly Tab[];
  /** The filter of each page, as each of its tabs has it. */
  readonly filters: readonly { readonly page: string; readonly tab: Tab }[];
}

export function pageProblems(saved: readonly (string | Saved)[], { tabs, filters }: Written, around: Around): string[] {
  return inFile(PAGES, [
    ...saved.flatMap((one) => {
      if (typeof one !== 'string') return iconProblems(one);
      return around.known.has(one) ? [] : [`Unknown page ${one}. Install its extension or remove it`];
    }),
    ...tabs.flatMap((tab) => problemsOf(tab, around).map((why) => `Tab ${tab.name} ${why}`)),
    ...new Set(
      filters
        .filter(({ tab }) => around.collections.all.has(tab.data)) // or the tab says it
        .flatMap(({ page, tab }) => problemsOf(tab, around).map((why) => `Page ${page} ${why}`)),
    ),
  ]);
}
