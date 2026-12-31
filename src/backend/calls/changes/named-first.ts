/** Whoever is named for a new record with stages. Its steps have one each, so they have the first of them. */
import type { Standing } from '#backend/cache/made/standing.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { allCalled } from '#backend/rules/names.ts';
import { nameNext } from './next.ts';

type Takes = Pick<TakesOf<'add'>, 'name' | 'properties' | 'by' | 'info'>;
type About = Omit<Parameters<typeof nameNext>[1], 'key' | 'title'>;

/** What else is said about it, and what names them once it is there. */
export function namedFirst(now: Before, takes: Takes) {
  const said = Object.entries(takes.properties ?? {});
  // A name that several properties have is refused with all others
  const isIt = (called: string) => {
    const [one, ...others] = allCalled(now.setup.properties.withOwn, called);
    return one?.id === 'assignee' && others.length === 0;
  };
  // A command always gives a list
  const [named, ...more] = [said.find(([called]) => isIt(called))?.[1] ?? []].flat().map(String);
  if (more.length > 0) throw new Refused('Name one user as the assignee, or omit it');
  const { by, info, name: title } = takes;
  return {
    others: { ...takes, properties: Object.fromEntries(said.filter(([called]) => !isIt(called))) },
    nameFirst: (about: About, left: Standing, all: Change) =>
      nameNext(now, { ...about, title }, { ...left, stands: left.now?.steps }, { assignee: named, by, info }, all),
  };
}
