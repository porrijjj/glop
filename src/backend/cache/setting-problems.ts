/** What is wrong with the pages of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { meant } from '#backend/rules/filters.ts';
import { PAGES } from '#backend/files/places.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { iconName, noIcon } from '#calls/shapes/icons.ts';
import type { Collections } from './collections.ts';
import { inFile } from './list-problems.ts';
import { isOfUsers, ME, type Property } from './properties.ts';
import type { Tab } from './tabs.ts';
import { lackingViews, viewProblems } from './views.ts';

interface Named {
  readonly id: string;
  readonly name: string;
  readonly icon?: string;
}
interface Saved extends Named {
  readonly tabs: readonly Named[];
}

const unknownIcon = (place: string, icon: string | undefined): string[] =>
  icon === undefined || iconName.safeParse(icon).success ? [] : [`${place}: ${noIcon(icon)}`];

/** A page or a tab with a name that no icon has shows as if it named none. */
const iconProblems = ({ name, icon, tabs }: Saved): string[] => [
  ...unknownIcon(`Page ${name}`, icon),
  ...tabs.flatMap((tab) => unknownIcon(`Tab ${tab.name}`, tab.icon)),
];

/** The choices of a property that it doesn't have. An empty one is for having none. */
function unknownChoices(property: Property, named: readonly string[]): string[] {
  const { id, name, choices } = property;
  const isWhoeverAsks = named.includes(ME.id) && choices?.some((one) => one.id === ME.id) !== true;
  if (isWhoeverAsks && !isOfUsers(property)) return [`uses ${ME.id} for ${name}, which is not a user property`];
  if (choices === undefined) return [];
  const known = new Set(['', ...choices.map((one) => one.id)]);
  return meant(id, named)
    .filter((one) => !known.has(one))
    .map((one) => `uses unknown value ${one} for ${name}`);
}

type AroundViews = Parameters<typeof viewProblems>[1];
interface Around extends AroundViews {
  readonly collections: Collections;
}

/** What a tab was given that means nothing here. */
function problemsOf(tab: Tab, around: Around): string[] {
  const { collections, without } = around;
  const { data, group, splits, sort, columns, filter, picked } = tab;
  const collection = collections.all.get(data);
  if (data === '') return viewProblems(tab, around);
  if (!collection) return [`references ${data}, which is not available here. Fix the name or install its extension`];
  const properties = [...collection.properties, collection.order];
  const property = (id: string) => properties.find((one) => one.id === id);
  const named = [group, sort?.by, ...splits, ...filter.keys(), ...picked.keys()].filter((id) => id !== undefined);
  const by = group === undefined ? undefined : property(group);
  const chosen = [...filter, ...picked, ...(by && typeof columns === 'object' ? [[by.id, columns] as const] : [])];
  return [
    ...viewProblems(tab, around),
    ...[...new Set(named)]
      .filter((id) => !property(id))
      .map((id) => `references property ${id}, which is not available for these records`),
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

/** The page and the tab that a project wants to open at have to be there. */
export function defaultProblems(named: string | undefined, saved: readonly Saved[]): string[] {
  if (named === undefined) return [];
  const [id, tab] = named.split('/');
  const page = saved.find((one) => one.id === id);
  if (!page) return inFile(PAGES, [`default_page references unknown page ${id}${toUse(idsOf(saved), ' or ')}`]);
  return tab === undefined || page.tabs.some((one) => one.id === tab)
    ? []
    : inFile(PAGES, [
        `default_page references unknown tab ${tab} on page ${page.name}${toUse(idsOf(page.tabs), ' or ')}`,
      ]);
}

export function pageProblems(saved: readonly Saved[], { tabs, filters }: Written, around: Around): string[] {
  const inPages = inFile(PAGES, [
    ...saved.flatMap(iconProblems),
    ...tabs.flatMap((tab) => problemsOf(tab, around).map((why) => `Tab ${tab.name} ${why}`)),
    ...new Set(
      filters
        .filter(({ tab }) => around.collections.all.has(tab.data)) // or the tab says it
        .flatMap(({ page, tab }) => problemsOf(tab, around).map((why) => `Page ${page} ${why}`)),
    ),
  ]);
  return [...inPages, ...lackingViews(tabs, around)];
}
