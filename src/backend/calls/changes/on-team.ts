/** How whoever uses this computer is on the team of a project. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Before } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Change } from '#backend/files/change.ts';
import { addYou } from '#backend/files/team.ts';
import { withoutValues } from './lines-of-values.ts';
import { asNow, type You } from '#backend/files/you.ts';
import { asThem, faceOf, namesake } from '#backend/rules/team.ts';

/** Whether a text in JSON names somebody by their ID. */
export const isNamedIn = ({ id }: You, json: string | undefined): boolean =>
  json?.includes(JSON.stringify(id)) === true;

const withYou = (now: Now, you: You): Before => {
  const before = now.setup.team.find(({ id }) => id === you.id);
  const others = now.setup.team.filter((one) => one !== before);
  const own = { id: you.id, name: you.name, color: you.color, type: 'person' as const };
  const team = [...others, own];
  const users = [...now.setup.users.filter(({ id }) => id !== you.id), own];
  return { ...now, you, ...(before && { formerly: before.name }), setup: { ...now.setup, team, users } };
};

/** Whether they are on the team as they are now, and not as they were before a new name or color. */
export const isUpToDate = ({ setup: { team } }: Now, you: You): boolean =>
  team.some((one) => one.id === you.id && one.name === you.name && faceOf(one).color === you.color);

/** Refuses whoever is called like somebody else on the team. */
export function refuseNamesake({ setup: { name, team } }: Pick<Now, 'setup'>, you: You): void {
  const other = namesake(team, you);
  if (!other) return;
  const why = `Another user in ${name} is already named ${other.name}.`;
  if (other.type === 'agent') throw new Refused(`${why} Choose a different name`);
  throw new Refused({
    page: `${why} Select that existing user or choose a different name`,
    typed: `${why} If that is you, run ${asThem(other)}. Otherwise choose a different name`,
  });
}

/**
 * Whoever uses this computer is on the team, the way they are now, from the first change on that names them, such as as the
 * one who makes it. So the change is made as if that were so already, and only then their entry follows, in the same change.
 */
export function withThem<Of>(you: You, now: Now, all: Change, work: (now: Before) => Of): Of {
  const answer = work(withYou(now, you));
  if (all.writes.some(({ content, before }) => isNamedIn(you, content) && !isNamedIn(you, before?.toString())))
    addYou(all, you, withoutValues(now.setup.properties, { type: 'user' }));
  return answer;
}

/** A project follows with a new name or color once they write something there, and this one now. */
export function tell(here: Here, project: string, said: You): Promise<void> {
  let you = said;
  const work = (now: Now, all: Change) => {
    refuseNamesake(now, you);
    if (now.setup.team.some(({ id }) => id === you.id))
      addYou(all, you, withoutValues(now.setup.properties, { type: 'user' }));
    return () => {};
  };
  return here.change(project, work, async () => {
    you = await asNow(here.keeps, said);
  });
}
