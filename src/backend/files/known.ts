/** The projects that somebody opened or made on this computer, the last one first. */
import { realpathSync } from 'node:fs';
import { basename } from 'node:path';
import { z } from 'zod';
import { AtHome } from './at-home.ts';

/** Its ID is in the addresses of the page, so it stays the same. Two checkouts of one project have two. */
const known = z.strictObject({ id: z.string().min(1), folder: z.string().min(1) });
export type Known = Readonly<z.infer<typeof known>>;
const projects = new AtHome('projects.json', z.array(known));

export const knownOn = (home: string): readonly Known[] => projects.read(home) ?? [];

/** An ID after the name of its folder that no other has. */
function idFor(folder: string, others: readonly Known[]): string {
  const name = basename(folder) || 'project';
  for (let n = 1; ; n += 1) {
    const id = n > 1 ? `${name}-${n}` : name;
    if (!others.some((one) => one.id === id)) return id;
  }
}

/** Remembers the project in a folder. */
export function know(home: string, folder: string): Known {
  const own = realpathSync.native(folder); // however somebody wrote it
  const isIt = (one: Known) => one.folder === own;
  const [last] = knownOn(home);
  if (last && isIt(last)) return last;
  let found: Known | undefined;
  projects.change(home, (all = []) => {
    found = all.find(isIt) ?? { id: idFor(own, all), folder: own };
    return [found, ...all.filter((one) => !isIt(one))];
  });
  return found ?? { id: idFor(own, []), folder: own };
}
