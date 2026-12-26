/** The files of a team, one for each user. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Change } from './change.ts';
import * as formats from './formats.ts';
import { textsIn } from './look.ts';
import * as places from './places.ts';
import { Problems } from './problems.ts';
import { userOf } from './read.ts';
import type { You } from './you.ts';

/** Every user somebody ever added, with the place of their file. */
function filesIn(root: string): [id: string, place: string][] {
  const folder = join(root, places.TEAM);
  if (!existsSync(folder)) return [];
  return readdirSync(folder).flatMap((name): [string, string][] => {
    const place = `${places.TEAM}/${name}`;
    const id = userOf(place);
    return id === undefined ? [] : [[id, place]];
  });
}

/** Who is on the team of a project, without looking at anything else in it. */
export function teamIn(root: string): ReadonlyMap<string, formats.User> {
  const problems = new Problems();
  return new Map(
    filesIn(root).flatMap(([id, place]) => {
      const user = problems.read(formats.user, textsIn(root), place);
      return user && !user.deleted ? [[id, user]] : [];
    }),
  );
}

/** Puts a new user on the team. */
export function addUser(all: Change, id: string, said: Pick<formats.User, 'name' | 'type' | 'about'>): void {
  all.add(formats.user, places.newUser(said.name, id), { ...said, manager: null, color: null, deleted: false });
}

/**
 * Puts the user of this computer on the team. Their file is called only by their ID, so two branches that both add them
 * have the same one. Somebody who was on the team before gets back the file they had.
 */
export function addYou(all: Change, { id, name, color }: You): void {
  const before = filesIn(all.root).find(([one]) => one === id)?.[1];
  if (before === undefined) {
    const user = { name, type: 'person', about: null, manager: null, color, deleted: false } as const;
    all.add(formats.user, places.userAt(id), user);
  } else all.edit(formats.user, before, (now) => ({ ...now, name, color, deleted: false }));
}
