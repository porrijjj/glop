import type { Here } from '#backend/calls/here.ts';
import { writeSkills } from '#backend/calls/installed.ts';
import { shownUser } from '#backend/calls/people.ts';
import { oneAtATime } from '#backend/calls/patience.ts';
import { butHere } from '#backend/calls/refusal.ts';
import { become } from '#backend/files/you.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { you as definition } from '#calls/projects.ts';
import { becomes } from './becomes.ts';
import { refuseNamesake, tell } from './on-team.ts';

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
  const { name, color } = takes;
  const project = (name ?? color) === undefined ? undefined : takes.project;
  const [next, there] = await Promise.all([
    becomes(here, takes),
    project === undefined ? undefined : here.ask(project, ({ setup }) => ({ setup })),
  ]);
  let skills: string[] = [];
  const now = await become(here.keeps, (before) => {
    const said = next(before);
    if (there) refuseNamesake(there, said); // before anything is saved
    if (before === undefined) skills = writeSkills(here.home);
    return said;
  });
  // Only now, since whatever else is written there from here on has the new name too
  if (project !== undefined)
    await tell(here, project, now).catch((error: unknown) => {
      throw butHere(error, (why) => `Your user was updated on this computer, but not in this project. ${why}`);
    });
  return { you: shownUser({ ...now, type: 'person' }), skills };
}
