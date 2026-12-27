/** Which projects on this computer need an extension. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { parsed, Unreadable } from '#backend/files/json.ts';
import { knownOn } from '#backend/files/known.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isOtherRepo } from '#backend/files/repo.ts';
import type { Known } from './installed.ts';

const NEEDS = z.looseObject({ extensions: z.array(z.looseObject({ id: z.string(), from: z.string().optional() })) });

/** Only what a project says itself. One that nobody can read right now is no reason to stop. */
function needsOf(project: string) {
  try {
    const { data } = NEEDS.safeParse(parsed(readFileSync(join(project, PROJECT), 'utf8')));
    return data?.extensions ?? [];
  } catch (error) {
    if (error instanceof Unreadable || (error instanceof Error && 'code' in error)) return [];
    throw error;
  }
}

/** Whether it has to be removed from a project before anybody uninstalls it. One that the project gets from another repo has not. */
export function holds(project: string, { id, from }: Pick<Known, 'id' | 'from'>): boolean {
  return needsOf(project).some((one) => one.id === id && !isOtherRepo(one.from, from));
}

/** `project` is the one that somebody is in, which Glopper can still know nothing of. */
export function projectsWith(home: string, id: string, project: string | undefined): string[] {
  const projects = new Set([
    ...(project === undefined ? [] : [project]),
    ...knownOn(home).saved.map(({ folder }) => folder),
  ]);
  return [...projects].filter((one) => needsOf(one).some((its) => its.id === id));
}
