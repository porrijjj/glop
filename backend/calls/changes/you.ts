import { Refused } from '#backend/cache/refused.ts';
import { newId } from '#backend/files/ids.ts';
import { beOn, type You } from '#backend/files/you.ts';
import type { Here } from '#backend/calls/here.ts';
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
      ? 'There is nobody to go on as, since no project here has a person on its team'
      : `No person in a project here is called ${called}. Use ${names}`,
  );
}

/** It isn't saved in any project before they write something there. */
export function you(here: Here, { name, color, as }: Taken<typeof definition>): Given<(typeof definition)['gives']> {
  const person = as === undefined ? undefined : personCalled(here, as);
  const now = beOn(here.home, (before): You => {
    const known = person ?? before;
    const [id, called] = [known?.id ?? newId(), name ?? known?.name];
    if (called === undefined) throw new Refused('Nobody has said who they are on this computer yet, so give a name');
    return {
      id,
      name: called,
      color: color ?? known?.color ?? userColor.parse(faceOf({ id, name: called }).color),
    };
  });
  return { you: shownUser({ ...now, type: 'person' }) };
}
