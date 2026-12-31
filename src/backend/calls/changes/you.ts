import type { Here } from '#backend/calls/here.ts';
import { writeSkills } from '#backend/calls/installed.ts';
import { shownUser } from '#backend/calls/people.ts';
import { oneAtATime } from '#backend/calls/patience.ts';
import { become, youIn } from '#backend/files/you.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { you as definition } from '#calls/projects.ts';
import { becomes } from './becomes.ts';
import { tell } from './on-team.ts';

/** In the order they came, so the last name is the one that stays, here and in the project. */
const inLine = oneAtATime();

/**
 * Nobody is on the team of a project before they write something there. Whoever says it for the first time sets Glopper
 * up, so that is when agents get its skill. Somebody who deletes that afterwards doesn't want it, so it never comes
 * back from here.
 */
export const you = (here: Here, takes: Taken<typeof definition>): Promise<Given<(typeof definition)['gives']>> =>
  inLine(here.home, Promise.resolve(), () => becoming(here, takes));

async function becoming(here: Here, takes: Taken<typeof definition>): Promise<Given<(typeof definition)['gives']>> {
  const { name, color, project } = takes;
  const next = await becomes(here, takes);
  // First, because it can be refused, and then nothing is saved
  if (project !== undefined && (name ?? color) !== undefined) await tell(here, project, next(await youIn(here.keeps)));
  let skills: string[] = [];
  const now = await become(here.keeps, (before) => {
    const said = next(before);
    if (before === undefined) skills = writeSkills(here.home);
    return said;
  });
  return { you: shownUser({ ...now, type: 'person' }), skills };
}
