import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Change } from '#backend/files/change.ts';
import { addYou } from '#backend/files/team.ts';
import { type You, youOn } from '#backend/files/you.ts';
import { namesake } from '#backend/rules/team.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';

/** Whether a text in JSON names somebody by their ID. */
const isNamedIn = ({ id }: You, json: string | undefined): boolean => json?.includes(JSON.stringify(id)) === true;

const withYou = (now: Now, you: You): Before => {
  const team = [...now.setup.team, { id: you.id, name: you.name, color: you.color, type: 'person' as const }];
  return { ...now, you, setup: { ...now.setup, team } };
};

/**
 * Whoever uses this computer is on the team from the first change on that names them, such as as the one who makes it. So
 * the change is made as if they were on it already, and only then they are added, in the same change.
 */
function withThem<Of>(you: You, now: Now, all: Change, work: (now: Before) => Of): Of {
  const answer = work(withYou(now, you));
  if (all.writes.some(({ content, before }) => isNamedIn(you, content) && !isNamedIn(you, before?.toString())))
    addYou(all, you);
  return answer;
}

/** Makes a change in its project while nobody else can. */
export const changing =
  <Of extends InProject>(changes: Changes<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.change(takes.project, (now, all) => {
      const you = youOn(here.home);
      if (!you || now.setup.team.some(({ id }) => id === you.id)) return changes({ ...now, you }, takes, all);
      const other = namesake(now.setup.team, you);
      if (!other) return withThem(you, now, all, (then) => changes(then, takes, all));
      if (isNamedIn(you, JSON.stringify(takes)))
        throw new Refused(
          `Another user of ${now.setup.name} is called ${other.name} already. Go on as them, or choose another name for yourself`,
        );
      return changes({ ...now, you }, takes, all);
    });
