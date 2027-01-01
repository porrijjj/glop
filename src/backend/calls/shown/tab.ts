/** What the page knows of a tab. */
import type { Everything } from '#backend/cache/everything.ts';
import { viewAlone, viewsOf } from '#backend/cache/views.ts';
import type { Tab } from '#backend/cache/tabs.ts';
import { isSubtype } from '#backend/cache/properties.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';

type Shown = Given<(typeof project)['gives']>['pages'][number]['tabs'][number];

/** What says which records a tab is about. With only these it leaves out none of them. */
const isNarrowed = ({ filter, not }: Tab, { properties }: Everything['setup']['collections']) => {
  const kinds = new Set(['type', ...properties.filter(isSubtype).map(({ id }) => id)]);
  return [...filter.keys(), ...not.keys()].some((property) => !kinds.has(property));
};

export function tabOf(tab: Tab, { setup }: Everything): Shown {
  const { id, name, icon, options } = tab;
  const collection = setup.collections.all.get(tab.data);
  const alone = viewAlone(tab, setup);
  const offers = collection ? viewsOf(tab, collection, setup) : alone && { all: [alone], first: alone };
  return {
    id,
    name,
    ...(icon !== undefined && { icon }),
    views: offers?.all.map((view) => view.id) ?? [],
    first: offers?.first.id ?? '',
    ...(options && { options }),
    filtered: isNarrowed(tab, setup.collections),
  };
}
