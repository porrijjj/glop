/** What is wrong with the pages of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { PAGES } from '#backend/files/places.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { iconName, noIcon } from '#calls/shapes/icons.ts';
import type { Collections } from './collections.ts';
import { inFile } from './list-problems.ts';
import type { Property } from './properties.ts';
import { meant } from './scope.ts';
import type { Tab } from './tabs.ts';
import { lackingViews, viewProblems } from './views.ts';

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

type AroundViews = Parameters<typeof viewProblems>[1];
interface Around extends AroundViews {
  readonly collections: Collections;
  /** The pages that glop and the extensions bring, also those that nobody can use here. */
  readonly known: ReadonlySet<string>;
}

/** What a tab was given that means nothing here. */
function problemsOf(tab: Tab, around: Around): string[] {
  const { collections, without } = around;
  const { data, group, splits, sort, columns, filter, picked } = tab;
  const collection = collections.all.get(data);
  if (data === '') return viewProblems(tab, around);
  if (!collection) return [`shows ${data}, which is not available here. Install its extension`];
  const properties = [...collection.properties, collection.order];
  const property = (id: string) => properties.find((one) => one.id === id);
  const named = [group, sort?.by, ...splits, ...filter.keys(), ...picked.keys()].filter((id) => id !== undefined);
  const by = group === undefined ? undefined : property(group);
  const chosen = [...filter, ...picked, ...(by && typeof columns === 'object' ? [[by.id, columns] as const] : [])];
  return [
    ...viewProblems(tab, around),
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
  const inPages = inFile(PAGES, [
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
  return [...inPages, ...lackingViews(tabs, around)];
}
