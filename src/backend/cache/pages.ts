/** The pages of a project with their tabs, the way the project wrote them. Glopper has none of its own. */
import type { Filter } from '#backend/rules/definitions.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import type { IconName } from '#calls/shapes/icons.ts';
import type { DrawnPage } from './icons.ts';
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

export function pagesOf({ without, uses, views, collections, pages: written, defaultPage }: WholeSetup): Given {
  const tabOf = (tab: SavedTab) => tabFrom(tab, collections.ids);
  const isKnown = (tab: Tab) =>
    tab.data === '' ? viewAlone(tab, { views }) !== undefined : collections.all.has(tab.data);
  const pages = written.map(({ tabs, icon, filter, id, name }: DrawnPage): Page => {
    const all = tabs.map((tab) => tabOf({ ...tab, filter: both(filter, tab.filter) }));
    return { id, name, ...(icon !== undefined && { icon }), tabs: all.filter(isKnown) };
  });
  // The filter of a page with the name of the page, to say what is wrong with it once
  const filters = written.flatMap(({ name, filter, tabs }) =>
    filter
      ? tabs.map((tab) => ({ page: name, tab: tabOf({ id: tab.id, name: tab.name, data: tab.data ?? '', filter }) }))
      : [],
  );
  const all = { tabs: written.flatMap(({ tabs }) => tabs.map(tabOf)), filters };
  const notices = [
    ...pageProblems(all, { collections, uses, without, views }),
    ...defaultProblems(defaultPage, written),
  ];
  return { pages, opens: opensAt(defaultPage, pages), notices };
}

/** What to say about a page that isn't there. */
export const unknownPage = (id: string, pages: readonly Page[]): string =>
  `Unknown page ${id}${toUse(idsOf(pages), ' or ')}`;
