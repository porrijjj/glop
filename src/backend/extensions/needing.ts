/** Which projects on this computer need an extension. */
import { z } from 'zod';
import { parsed, Unreadable } from '#backend/files/json.ts';
import { knownOn } from '#backend/files/known.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isOtherRepo } from '#backend/files/repo.ts';
import { storageOf } from '#backend/storage/storage-of.ts';
import type { Known } from './installed.ts';

const NEEDS = z.looseObject({ extensions: z.array(z.looseObject({ id: z.string(), from: z.string().optional() })) });

/** Only what a project says itself. One that nobody can read right now is no reason to stop. */
async function needsOf(project: string) {
  const says = (await storageOf(project).texts([PROJECT])).get(PROJECT);
  if (typeof says !== 'string') return [];
  try {
    return NEEDS.safeParse(parsed(says)).data?.extensions ?? [];
  } catch (error) {
    if (error instanceof Unreadable) return [];
    throw error;
  }
}

/** Whether it has to be removed from a project before anybody uninstalls it. One that the project gets from another repo has not. */
export async function holds(project: string, { id, from }: Pick<Known, 'id' | 'from'>): Promise<boolean> {
  return (await needsOf(project)).some((one) => one.id === id && !isOtherRepo(one.from, from));
}

/** `project` is the one that somebody is in, which Glopper can still know nothing of. */
export async function projectsWith(home: string, id: string, project: string | undefined): Promise<string[]> {
  const projects = new Set([
    ...(project === undefined ? [] : [project]),
    ...knownOn(home).saved.map(({ folder }) => folder),
  ]);
  const needs = await Promise.all(Array.from(projects, async (one) => ({ one, its: await needsOf(one) })));
  return needs.filter(({ its }) => its.some((extension) => extension.id === id)).map(({ one }) => one);
}
