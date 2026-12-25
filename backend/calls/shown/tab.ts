/** What the page knows of a tab. */
import type { Everything } from '#backend/cache/everything.ts';
import { viewsOf } from '#backend/cache/pages.ts';
import type { Tab } from '#backend/cache/tabs.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';

type Shown = Given<(typeof project)['gives']>['sections'][number];

export function tabOf(tab: Tab, { setup }: Everything): Shown {
  const { id, name, icon, views = [], filter } = tab;
  const collection = setup.collections.all.get(tab.data);
  // An extension's own view knows by itself what to show
  const { all, first } = collection ? viewsOf(tab, collection) : { all: views, first: views[0] ?? '' };
  return { id, name, ...(icon !== undefined && { icon }), views: [...all], first, filtered: filter.size > 0 };
}
