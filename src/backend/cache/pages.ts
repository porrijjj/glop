/** The pages of a project with their tabs, the way the project wrote them. Glopper has none of its own. */
import type { Filter } from '#backend/rules/definitions.ts';
import { asOne, idsOf, toUse } from '#backend/rules/lists.ts';
import type { IconName } from '#calls/shapes/icons.ts';
import type { DrawnPage } from './icons.ts';
import { isSubtype } from './properties.ts';
import { defaultProblems, pageProblems } from './setting-problems.ts';
import type { WholeSetup } from './setup.ts';
import { type SavedTab, type Tab, tabFrom } from './tabs.ts';
import { viewAlone } from './views.ts';

export interface Page {
  readonly id: string;
  readonly name: string;
  readonly icon?: IconName;
  /** None when its extensions are missing. */
  readonly tabs: readonly Tab[];
}

/** Where a project opens. Without a tab, at the first one of the page. */
export interface Opens {
  readonly page: string;
  readonly tab?: string;
}

interface Given {
  readonly pages: readonly Page[];
  readonly opens: Opens;
  /** What somebody has to correct. */
  readonly notices: readonly string[];
}

/** The first page, unless the project names another one that is there. */
function opensAt(named: string | undefined, pages: readonly Page[]): Opens {
  const [id, tab] = named?.split('/') ?? [];
  const page = pages.find((one) => one.id === id);
  if (!page || (tab !== undefined && !page.tabs.some((one) => one.id === tab))) return { page: pages[0]?.id ?? '' };
  return { page: page.id, ...(tab !== undefined && { tab }) };
}

/** What a tab says about a property counts instead of what its page says about it. */
const both = (ofPage: Filter = {}, ofTab: Filter = {}): Filter => ({
  ...ofPage,
  ...ofTab,
  not: { ...ofPage.not, ...ofTab.not },
});

/**
 * The filter of a page in one of its tabs. A page about some subtypes is also about the validations and tools for them, and
 * those say with a property of their own which types they are for.
 */
function filterIn(
  data: string | undefined,
  { not, ...has }: Filter = {},
  { all, properties }: WholeSetup['collections'],
): Filter {
  const own = all.get(data ?? '')?.properties ?? [];
  const its = own.find(isSubtype);
  const isOne = (id: string) => properties.some((one) => one.id === id && isSubtype(one));
  const named = (id: string) => (its && isOne(id) && !own.some((one) => one.id === id) ? its.id : id);
  const inTab = <Of>(filters: Readonly<Record<string, Of>>) =>
    Object.fromEntries(Object.entries(filters).map(([id, choices]) => [named(id), choices]));
  return { ...inTab(has), ...(not && { not: inTab(not) }) };
}

export function pagesOf({ without, uses, views, collections, pages: written, defaultPage }: WholeSetup): Given {
  const tabOf = (tab: SavedTab) => tabFrom(tab, collections.ids);
  const isKnown = (tab: Tab) =>
    tab.data === '' ? viewAlone(tab, { views }) !== undefined : collections.all.has(tab.data);
  const pages = written.map(({ tabs, icon, filter, id, name }: DrawnPage): Page => {
    const all = tabs.map((tab) => tabOf({ ...tab, filter: both(filterIn(tab.data, filter, collections), tab.filter) }));
    return { id, name, ...(icon !== undefined && { icon }), tabs: all.filter(isKnown) };
  });
  // The filter of a page with the name of the page, to say what is wrong with it once
  const filters = written.flatMap(({ name, filter, tabs }) =>
    filter
      ? tabs.map(({ id, name: own, data = '' }) => ({
          page: name,
          tab: tabOf({ id, name: own, data, filter: filterIn(data, filter, collections) }),
        }))
      : [],
  );
  const all = { tabs: written.flatMap(({ tabs }) => tabs.map(tabOf)), filters };
  const notices = [
    ...pageProblems(all, { collections, uses, without, views }),
    ...defaultProblems(defaultPage, written),
  ];
  return { pages, opens: opensAt(defaultPage, pages), notices };
}

/** What to say about a place with a list that isn't there. Somebody can have typed only a tab, a section or a page. */
export function unknownPlace(
  [owner, typed]: readonly [owner: string, typed: string],
  pages: readonly Page[],
  sections: readonly { readonly tab: Tab }[],
): string {
  if (owner !== '') return `Unknown page ${owner}${toUse(idsOf(pages), ' or ')}`;
  const isMeant = ({ id }: { readonly id: string }) => id === asOne(typed);
  const meant = [
    ...pages.flatMap((page) =>
      page.tabs.filter((tab) => isMeant(page) || isMeant(tab)).map(({ id }) => `${page.id}/${id}`),
    ),
    ...sections.filter(({ tab }) => isMeant(tab)).map(({ tab }) => `ID/${tab.id}`),
  ];
  if (meant.length > 0) return `Incomplete tab ${typed}${toUse(meant, ' or ')}`;
  return `${typed === '' ? 'No tab given' : `Unknown tab ${typed}`}. Use PAGE/TAB or ID/SECTION`;
}
