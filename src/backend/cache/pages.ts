/** The pages of a project with their tabs, the way the project wrote them. Glopper has none of its own. */
import { WORK } from '#backend/files/first-page.ts';
import type { Pages } from '#backend/files/formats.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { iconName, type IconName } from '#calls/shapes/icons.ts';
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

/** A project whose file of pages can't be read still shows its work. */
export function pagesOf({ without, uses, views, collections, pages: saved }: WholeSetup): Given {
  const written = saved.pages.length > 0 ? saved.pages : [WORK];
  const tabOf = (tab: SavedTab) => tabFrom(tab, collections.ids);
  const isKnown = (tab: Tab) =>
    tab.data === '' ? viewAlone(tab, { views }) !== undefined : collections.all.has(tab.data);
  const pages = written.map(({ tabs, icon: named, filter, id, name }: Pages['pages'][number]): Page => {
    const icon = iconName.safeParse(named).data;
    const all = tabs.map((tab) => tabOf({ ...tab, filter: { ...filter, ...tab.filter } }));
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
    ...pageProblems(written, all, { collections, uses, without, views }),
    ...defaultProblems(saved.default_page, written),
  ];
  return { pages, opens: opensAt(saved.default_page, pages), notices };
}

/** What to say about a page that isn't there. */
export const unknownPage = (id: string, pages: readonly Page[]): string =>
  `Unknown page ${id}${toUse(idsOf(pages), ' or ')}`;
