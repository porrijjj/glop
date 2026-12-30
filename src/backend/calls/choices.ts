import { CATEGORY, type Property } from '#backend/cache/properties.ts';
import { startsOf, usedIn } from '#backend/cache/starts.ts';
import { searched } from '#backend/cache/words.ts';
import type { Taken } from '#calls/call.ts';
import type { choices as definition } from '#calls/choices.ts';
import { meantBy, tabCalled } from './asked.ts';
import type { Answers } from './does.ts';
import { aboutsOf, choicesOf, propertiesOf, someOf } from './offered.ts';
import { Mentioned } from './shown/names.ts';

const idsOf = (properties: readonly Property[]) => properties.map(({ id }) => id);

const isAsked = ({ tab, words, filters, not }: Partial<Taken<typeof definition>>) =>
  [tab, words, filters, not].some((one) => one !== undefined);

export const choices: Answers<typeof definition> = (now, { properties = [], matching = '', take, ...asked }) => {
  const gathered = now.all.gathered({ tab: tabCalled(now, asked.tab), me: now.me.id });
  const { ignored, ...meant } = meantBy(gathered, asked, now.me);
  const picks = usedIn(gathered, startsOf(gathered), meant);
  const on = [...picks.filters, ...picks.not];
  const mentioned = new Mentioned(now);
  for (const [, named] of on) for (const choice of named) mentioned.add(choice);
  const wanted = {
    picks: isAsked(asked) ? picks : undefined,
    words: searched(matching),
    take: take === 'all' ? Number.MAX_SAFE_INTEGER : take,
  };
  const some = propertiesOf(now, gathered, properties, asked.tab !== undefined).map(
    (one) => [one.id, someOf(now, gathered, one, wanted)] as const,
  );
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
    choices: Object.fromEntries(some.map(([id, { ids }]) => [id, ids.map(mentioned.add)])),
    more: Object.fromEntries(
      some.flatMap(([id, { ids, count }]) => (count > ids.length ? [[id, count - ids.length]] : [])),
    ),
    abouts: aboutsOf(
      now,
      some.flatMap(([, { ids }]) => ids),
    ),
    ...(ignored.length > 0 && { ignored }),
    names: mentioned.all(),
  };
};
