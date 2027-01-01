/** The projects that somebody opened or made on this computer, the last one first. */
import { basename } from 'node:path';
import { z } from 'zod';
import { ListAtHome } from './list-at-home.ts';
import { realPath } from './real-path.ts';

/** Its ID is in the addresses of the page, so it stays the same. Two checkouts of one project have two. */
const known = z.strictObject({ id: z.string().min(1), folder: z.string().min(1) });
export type Known = Readonly<z.infer<typeof known>>;
const projects = new ListAtHome('projects', 'projects', 1, known);

/**
 * `why` is set when nobody can read which ones those are. That stops none of them, so Glopper goes on without the list.
 */
export const knownOn = (home: string): { readonly saved: readonly Known[]; readonly why?: string } =>
  projects.tried(home);

/** An ID after the name of its folder that no other has. */
function idFor(folder: string, others: readonly Known[]): string {
  const name = basename(folder) || 'project';
  for (let n = 1; ; n += 1) {
    const id = n > 1 ? `${name}-${n}` : name;
    if (!others.some((one) => one.id === id)) return id;
  }
}

/** The one in a folder, however somebody wrote that. */
function isIn(folder: string): (one: Known) => boolean {
  const own = realPath(folder);
  return (one) => one.folder === own;
}

/** The project in a folder when it is on the list already. Then its ID stays the same, whatever else happens. */
export const listedOn = (home: string, folder: string): Known | undefined => knownOn(home).saved.find(isIn(folder));

/**
 * Remembers the project in a folder as the last one, while everything else goes on. While nobody can read those that were
 * remembered, that is only until Glopper ends, and its ID is one that none of the `others` has.
 */
export async function know(home: string, folder: string, others: readonly Known[] = []): Promise<Known> {
  const own = realPath(folder);
  const isIt = isIn(folder);
  const {
    saved: [last],
    why,
  } = knownOn(home);
  if (why !== undefined) return others.find(isIt) ?? { id: idFor(own, others), folder: own };
  if (last && isIt(last)) return last;
  const [now] = await projects.change(home, (all) => {
    const found = all.find(isIt) ?? { id: idFor(own, all), folder: own };
    return [found, ...all.filter((one) => !isIt(one))];
  });
  return now ?? { id: idFor(own, []), folder: own };
}

/** Takes the project in a folder off the list, also when that folder is gone. Nothing in it changes. */
export async function forget(home: string, folder: string): Promise<void> {
  await projects.change(home, (all) => all.filter((one) => one.folder !== folder));
}
