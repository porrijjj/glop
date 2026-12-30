/** The files of a team, one for each user. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Change } from './change.ts';
import * as formats from './formats.ts';
import type { Files } from './look.ts';
import * as places from './places.ts';
import { type Problem, Problems } from './problems.ts';
import { userOf } from './read.ts';
import type { You } from './you.ts';

/** Every user somebody ever added with the place of their file, given the names of all that is in the folder of the team. */
const filesOf = (names: readonly string[]): [id: string, place: string][] =>
  names.flatMap((name): [string, string][] => {
    const place = `${places.TEAM}/${name}`;
    const id = userOf(place);
    return id === undefined ? [] : [[id, place]];
  });

function filesIn(root: string): [id: string, place: string][] {
  const folder = join(root, places.TEAM);
  return existsSync(folder) ? filesOf(readdirSync(folder)) : [];
}

export interface Team {
  readonly users: ReadonlyMap<string, formats.User>;
  /** Which of their files nobody can read. */
  readonly lost: readonly Problem[];
}

/** Where the files of all users are, given the names of all that is in the folder of the team. */
export const teamFiles = (names: readonly string[]): string[] => filesOf(names).map(([, place]) => place);

/** Who is on the team of a project, given the files of all its users. */
export function teamIn(all: readonly string[], files: Pick<Files, 'text'>): Team {
  const problems = new Problems();
  const users = all.flatMap((place): [string, formats.User][] => {
    const [id, user] = [userOf(place), problems.read(formats.user, files, place)];
    return id !== undefined && user && !user.archived ? [[id, user]] : [];
  });
  return { users: new Map(users), lost: problems.lost };
}

/** Puts a new user on the team. */
export function addUser(all: Change, id: string, said: Omit<formats.User, 'color' | 'archived'>): void {
  all.add(formats.user, places.newUser(said.name, id), { ...said, color: null, archived: false });
}

/** Changes what the file of a user says. */
export function editUser(all: Change, id: string, now: (before: formats.User) => formats.User): void {
  const place = filesIn(all.root).find(([one]) => one === id)?.[1];
  if (place !== undefined) all.edit(formats.user, place, now);
}

/** Takes a user off the team, or back. Their file stays, so whatever names them can still say who that is. */
export const archive = (all: Change, id: string, archived: boolean): void => {
  editUser(all, id, (now) => ({ ...now, archived }));
};

/** Gives a user another manager, or none with `null`. */
export const manage = (all: Change, id: string, manager: string | null): void => {
  editUser(all, id, (now) => ({ ...now, properties: { ...now.properties, manager } }));
};

/**
 * Puts the user of this computer on the team. Their file is called only by their ID, so two branches that both add them
 * have the same one. Somebody who was on the team before gets back the file they had. `properties` are for a new one.
 */
export function addYou(all: Change, { id, name, color }: You, properties: formats.User['properties']): void {
  const before = filesIn(all.root).find(([one]) => one === id)?.[1];
  if (before === undefined) {
    const user = { name, type: 'person', about: null, properties, color, archived: false } as const;
    all.add(formats.user, places.userAt(id), user);
  } else all.edit(formats.user, before, (now) => ({ ...now, name, color, archived: false }));
}
