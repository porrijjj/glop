import type { Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import { youOn } from '#backend/files/you.ts';
import { namesake } from '#backend/rules/team.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';
import { isNamedIn, isUpToDate, refuseNamesake, withThem } from './on-team.ts';
import { remarking } from './remarking.ts';

/** Makes a change in its project while nobody else can. */
export const changing = <Of extends InProject>(
  makes: Changes<Of>,
): ((here: Here, takes: Taken<Of>) => Promise<Given<Of['gives']>>) => {
  const changes = remarking(makes);
  return (here, { project, ...takes }) =>
    here.change(project, (now, all) => {
      const { home } = here;
      const you = youOn(home);
      if (!you || isUpToDate(now, you)) return changes({ ...now, you, home }, takes, all);
      if (!namesake(now.setup.team, you))
        return withThem(you, now, all, (then) => changes({ ...then, home }, takes, all));
      if (isNamedIn(you, JSON.stringify(takes))) refuseNamesake(now, you);
      return changes({ ...now, you, home }, takes, all);
    });
};
