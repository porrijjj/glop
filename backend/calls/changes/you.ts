import { Refused } from '#backend/cache/refused.ts';
import { newId } from '#backend/files/ids.ts';
import { beOn, type You } from '#backend/files/you.ts';
import type { Here } from '#backend/calls/here.ts';
import { writeSkills } from '#backend/calls/installed.ts';
import { peopleOn, shownUser } from '#backend/calls/people.ts';
import { faceOf, unclear, userNamed } from '#backend/rules/team.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { you as definition } from '#calls/projects.ts';
import { userColor } from '#calls/shapes/records.ts';

/** Somebody who is on the team of a project here. */
function personCalled(here: Here, called: string) {
  const people = peopleOn(here);
  const [why] = unclear(people, called);
  if (why !== undefined) throw new Refused(why);
  const person = userNamed(people, called);
  if (person) return person;
  const names = people.map(({ name }) => name).join(', ');
  throw new Refused(
    names === ''
      ? 'No existing person to continue as: no project here has a person on its team yet'
      : `No person in a project here is called ${called}. Use ${names}`,
  );
}

/**
 * It isn't saved in any project before they write something there. Whoever says it for the first time sets glop up, so that is
 * when agents get its skill. Somebody who deletes that afterwards doesn't want it, so it never comes back from here.
 */
export function you(here: Here, { name, color, as }: Taken<typeof definition>): Given<(typeof definition)['gives']> {
  const person = as === undefined ? undefined : personCalled(here, as);
  let skills: string[] = [];
  const now = beOn(here.home, (before): You => {
    const known = person ?? before;
    const [id, called] = [known?.id ?? newId(), name ?? known?.name];
    if (called === undefined) throw new Refused('No user is set up on this computer yet, so give your name');
    if (before === undefined) skills = writeSkills(here.home);
    return {
      id,
      name: called,
      color: color ?? known?.color ?? userColor.parse(faceOf({ id, name: called }).color),
    };
  });
  return { you: shownUser({ ...now, type: 'person' }), skills };
}
