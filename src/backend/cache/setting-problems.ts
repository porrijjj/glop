/** What is wrong with the pages of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { meant } from '#backend/rules/filters.ts';
import { PAGES } from '#backend/files/places.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import type { Collections } from './collections.ts';
import { inFile } from './list-problems.ts';
import { CATEGORY, isOfUsers, ME, type Property, userIn } from './properties.ts';
import type { Tab } from './tabs.ts';
import { lackingViews, viewProblems } from './views.ts';

interface Named {
  readonly id: string;
  readonly name: string;
}
interface Saved extends Named {
  readonly tabs: readonly Named[];
}

/** The choices of a property that it doesn't have. An empty one is for having none. */
function unknownChoices(property: Property, named: readonly string[]): string[] {
  const { id, name, choices } = property;
  const isWhoeverAsks =
    named.some((one) => userIn(property, one) === ME.id) && choices?.some((one) => one.id === ME.id) !== true;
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

/** A status category stands for its statuses there. */
const pickedAs = (id: string) => (id === CATEGORY ? 'status' : id);

/** What its viewers would start with both ways, which no filter can be. */
function pickedTwice({ picked: { filters, not } }: Tab): string[] {
  const has = new Set(Array.from(filters.keys(), pickedAs));
  return [...new Set(Array.from(not.keys(), pickedAs))].filter((id) => has.has(id));
}

/** What a tab was given that means nothing here. */
function problemsOf(tab: Tab, around: Around): string[] {
  const { collections, without } = around;
  const { data, group, splits, sort, columns, filter, not, picked } = tab;
  const inPicked = [...picked.filters, ...picked.not];
  const collection = collections.all.get(data);
  if (data === '') return viewProblems(tab, around);
  if (!collection) return [`references ${data}, which is not available here. Fix the name or install its extension`];
  const properties = [...collection.properties, collection.order];
  const property = (id: string) => properties.find((one) => one.id === id);
  const named = [group, sort?.by, ...splits, ...[...filter, ...not, ...inPicked].map(([id]) => id)].filter(
    (id) => id !== undefined,
  );
  const by = group === undefined ? undefined : property(group);
  const chosen = [
    ...filter,
    ...not,
    ...inPicked,
    ...(by && typeof columns === 'object' ? [[by.id, columns] as const] : []),
  ];
  const unpicked = inPicked.flatMap(([id]) => (property(id)?.kind === 'reaction' ? (property(id) ?? []) : []));
  return [
    ...viewProblems(tab, around),
    ...unpicked.map(({ name }) => `cannot use ${name} in picked; move it to filter`),
    ...pickedTwice(tab).map(
      (id) => `uses ${property(id)?.name ?? id} both inside and outside not in picked; use only one`,
    ),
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

export function pageProblems({ tabs, filters }: Written, around: Around): string[] {
  const inPages = inFile(PAGES, [
    ...tabs.flatMap((tab) => problemsOf(tab, around).map((why) => `Tab ${tab.name} ${why}`)),
    ...new Set(
      filters
        .filter(({ tab }) => around.collections.all.has(tab.data)) // or the tab says it
        .flatMap(({ page, tab }) => problemsOf(tab, around).map((why) => `Page ${page} ${why}`)),
    ),
  ]);
  return [...inPages, ...lackingViews(tabs, around)];
}
