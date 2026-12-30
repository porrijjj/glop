import { CATEGORY, type Property } from '#backend/cache/properties.ts';
import { Refused } from '#backend/cache/refused.ts';
import { startsOf, usedIn } from '#backend/cache/starts.ts';
import type { choices as definition } from '#calls/choices.ts';
import { meantBy, tabCalled } from './asked.ts';
import type { Answers } from './does.ts';
import { calledIn } from './meant.ts';
import { choicesOf, everyOf, wordsOf } from './offered.ts';
import { Mentioned } from './shown/names.ts';

const isChoice = ({ kind }: Property) => kind === 'choice';
const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

export const choices: Answers<typeof definition> = (now, { properties = [], ...asked }) => {
  const gathered = now.all.gathered({ tab: tabCalled(now, asked.tab), me: now.me.id });
  const { ignored, ...meant } = meantBy(gathered, asked, now.me);
  const picks = usedIn(gathered, startsOf(gathered), meant);
  const on = [...picks.filters, ...picks.not];
  const mentioned = new Mentioned(now);
  for (const [, named] of on) for (const choice of named) mentioned.add(choice);
  const all = gathered.collection.properties.filter(isChoice);
  const others = now.setup.collections.properties.filter(isChoice); // of users and of all else that isn't work
  const own = properties.map((called) => {
    const property = calledIn(all, called) ?? (asked.tab === undefined ? calledIn(others, called) : undefined);
    if (!property) throw new Refused(`No choices found for ${called}`);
    return property;
  });
  const every = (asked.tab === undefined ? own : []).flatMap((one) => {
    const ids = everyOf(now, gathered, one);
    return ids ? [[one.id, ids.map(mentioned.add)] as const] : [];
  });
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
    all: Object.fromEntries(every),
    abouts: wordsOf(
      now,
      every.flatMap(([, ids]) => ids),
    ),
    ...(ignored.length > 0 && { ignored }),
    names: mentioned.all(),
  };
};
