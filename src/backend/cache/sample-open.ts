/** Projects of tests that are open, and that take in things without anybody beside them. */
import { eventsOf, wholeOf } from '#backend/storage/whole.ts';
import { atOnce, type Steps } from './database.ts';
import type { How } from './how.ts';
import { Project } from './project.ts';
import { INSTALLED } from './sample-extension.ts';
import { type Looks, takeWhole } from './take-whole.ts';

/** Nobody else wants anything of the cache. */
export const ALONE: How = {
  ask: (work) => Promise.resolve(work()),
  change: (steps) => Promise.resolve(atOnce(steps())),
};

/** Does all of something that waits for answers in between. */
export async function waited<Of>(steps: Steps<Of>): Promise<Of> {
  let step = steps.next();
  for (; step.done !== true; step = steps.next()) await step.value;
  return step.value;
}

export const opened = (root: string): Project => new Project('bakery', root, INSTALLED);

/** What somebody sees who goes through all files of a project now. */
export const seenIn = async ({ storage, version }: Project) => {
  const looks: Looks = { since: version(), names: new Map() };
  return { seen: await wholeOf(storage), looks };
};

/** Takes in all files, as a command does, and gives the version with them. */
export async function look(project: Project): Promise<string> {
  const { seen, looks } = await seenIn(project);
  return (await takeWhole(project.taking, seen, { looks, how: ALONE })).version;
}

/** The same as the page does it, which also asks whether somebody corrected an event. */
export async function lookThoroughly(project: Project): Promise<void> {
  const { seen, looks } = await seenIn(project);
  const events = await eventsOf(project.storage, seen.files);
  await takeWhole(project.taking, { ...seen, events }, { looks, how: ALONE });
}
