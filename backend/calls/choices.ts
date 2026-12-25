import { CATEGORY, type Filters, type Gathered } from '#backend/cache/gathered.ts';
import type { Property } from '#backend/cache/properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { choices as definition } from '#calls/choices.ts';
import { askedIn } from './asked.ts';
import type { Answers } from './does.ts';
import { Mentioned } from './shown/names.ts';

/** The choices to filter by. What goes with other asset types than those picked is left out, unless it is on itself. */
function choicesOf(gathered: Gathered, property: Property, filters: Filters): string[] {
  const types = filters.get('asset-type') ?? [];
  const fit = gathered.filterable(property).filter((id) => gathered.fits(property, id, types));
  const offered = new Set([...fit, ...(filters.get(property.id) ?? [])]);
  const all = [...gathered.options(property).map(({ id }) => id), ''];
  return all.filter((id) => offered.has(id));
}

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

export const choices: Answers<typeof definition> = (now, { properties = [], ...asked }) => {
  const { tab, filters: picked } = askedIn(asked);
  const gathered = now.all.gathered({ tab });
  const filters = picked ? gathered.fitting(picked) : gathered.startingFilters();
  const mentioned = new Mentioned(now);
  const own = properties.map((id): [string, string[]] => {
    const property = gathered.choosable(id);
    if (!property) throw new Refused(`Nothing here can be filtered by ${id}`);
    return [id, choicesOf(gathered, property, filters).map(mentioned.add)];
  });
  const { group } = gathered.tab;
  return {
    version: now.version,
    filters: idsOf(
      gathered
        .offers([...filters.keys()])
        .filter((one) => one.id !== CATEGORY && choicesOf(gathered, one, filters).length > 0),
    ),
    groups: idsOf(gathered.offers(group === undefined ? [] : [group])),
    sorts: idsOf(gathered.sortable()),
    choices: Object.fromEntries(own),
    names: mentioned.all(),
  };
};
