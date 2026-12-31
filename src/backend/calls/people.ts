/** The people on the teams of all projects here or set up on this computer, and who of them uses it. */
import { pictureOf } from '#backend/cache/made/picture.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Problem } from '#backend/files/problems.ts';
import { knownIn, type You } from '#backend/files/you.ts';
import type { User } from '#backend/rules/team.ts';
import { teamOf } from '#backend/storage/single.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { face, userColor } from '#calls/shapes/records.ts';
import type { Here } from './here.ts';

type Drawn = Pick<User, 'id' | 'name' | 'type' | 'color'>;
type Known = Drawn & { readonly projects: string[] };

export const shownUser = ({ id, name, type: userType, color }: Drawn) => ({
  id,
  name,
  userType,
  face: face.parse(pictureOf({ id, name, type: userType, ...(color !== undefined && { color }) })),
});

export const shownYou = (you: You | undefined) => (you ? shownUser({ ...you, type: 'person' }) : null);

interface People {
  readonly people: readonly Known[];
  readonly lost: readonly Problem[];
}

/**
 * Each only once: whoever uses this computer the way it knows them, since a new name is here before it is there. All others as
 * the first project they are in says, and somebody who was the user here and is in none as they were last.
 */
export async function peopleOn(here: Here): Promise<People> {
  const [you, ...before] = (await knownIn(here.keeps)).map((one): Known =>
    Object.assign({ type: 'person' as const, projects: [] }, one),
  );
  const all = new Map(you && [[you.id, you]]);
  const lost: Problem[] = [];
  const projects = (await here.all()).filter(({ state }) => state !== 'missing');
  const teams = await Promise.all(projects.map(async (project) => ({ project, team: await teamOf(project.folder) })));
  for (const { project, team } of teams) {
    lost.push(...team.lost.map((one) => ({ ...one, place: `${project.folder}/${one.place}` })));
    for (const [id, { name, type, color }] of team.users) {
      if (type !== 'person') continue;
      const known = all.get(id) ?? { id, name, type, ...(color !== null && { color }), projects: [] };
      known.projects.push(project.name);
      all.set(id, known);
    }
  }
  for (const one of before) if (!all.has(one.id)) all.set(one.id, one);
  return { people: [...all.values()].toSorted((a, b) => (sortKey(a.name) < sortKey(b.name) ? -1 : 1)), lost };
}

export const people = async (here: Here): Promise<Given<(typeof calls.people)['gives']>> => ({
  people: (await peopleOn(here)).people.map((one) => Object.assign(shownUser(one), { projects: one.projects })),
});

/** The letters come from the name alone, so nobody has to be somebody yet. */
export const faces = (
  _here: Here,
  { name }: Taken<typeof calls.faces>,
): Promise<Given<(typeof calls.faces)['gives']>> =>
  Promise.resolve({
    faces: userColor.options.map((color) => shownUser({ id: '', name, type: 'person', color }).face),
  });
