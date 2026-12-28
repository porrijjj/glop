import type { Gathered } from '#backend/cache/gathered.ts';
import { CATEGORY, ME, type Property } from '#backend/cache/properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import { startsOf, usedIn } from '#backend/cache/starts.ts';
import type { Picks } from '#backend/cache/tabs.ts';
import type { choices as definition } from '#calls/choices.ts';
import { meantBy, tabCalled } from './asked.ts';
import { calledIn } from './meant.ts';
import type { Answers } from './does.ts';
import { Mentioned } from './shown/names.ts';

/** The choices to filter by. What goes with other types than those picked is left out, unless it is on itself. */
function choicesOf(gathered: Gathered, property: Property, picks: Picks): string[] {
  const on = [picks.filters, picks.not].flatMap((all) => all.get(property.id) ?? []);
  const me = gathered.isForMe(property) ? [ME.id] : [];
  const offered = new Set([...me, ...gathered.filterable(property, picks), ...on]);
  const all = new Set([...me, ...gathered.inMenu(property, on).map(({ id }) => id), '']);
  return [...all].filter((id) => offered.has(id));
}

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

export const choices: Answers<typeof definition> = (now, { properties = [], ...asked }) => {
  const gathered = now.all.gathered({ tab: tabCalled(now, asked.tab), me: now.me.id });
  const { ignored, ...meant } = meantBy(gathered, asked, now.me);
  const picks = usedIn(gathered, startsOf(gathered), meant);
  const on = [...picks.filters, ...picks.not];
  const mentioned = new Mentioned(now);
  for (const [, named] of on) for (const choice of named) mentioned.add(choice);
  const all = gathered.collection.properties.filter(({ kind }) => kind === 'choice');
  const own = properties.map((called) => {
    const property = calledIn(all, called);
    if (!property) throw new Refused(`No choices found for ${called}`);
    return property;
  });
  const declared = own.filter((property) => property.choices);
  const { group } = gathered.tab;
  return {
    version: now.version,
    filters: idsOf(
      gathered
        .offers(on.map(([id]) => id))
        .filter((one) => one.id !== CATEGORY && choicesOf(gathered, one, picks).length > 0),
    ),
    groups: idsOf(gathered.offers(group === undefined ? [] : [group])),
    sorts: idsOf(gathered.sortable()),
    choices: Object.fromEntries(own.map((one) => [one.id, choicesOf(gathered, one, picks).map(mentioned.add)])),
    all: Object.fromEntries(declared.map((one) => [one.id, gathered.inMenu(one).map(({ id }) => id)])),
    ...(ignored.length > 0 && { ignored }),
    names: mentioned.all(),
  };
};
