import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { projectAround } from './around.ts';
import * as places from './places.ts';
import { wordedAt } from './write.ts';

/** Why this folder can't become a project. */
export function whyNoProject(folder: string): string | undefined {
  const found = wordedAt(folder, () => statSync(folder, { throwIfNoEntry: false }));
  if (found?.isDirectory() !== true) return `Folder not found: ${folder}`;
  const around = projectAround(folder);
  if (around !== undefined) return `A Glopper project already exists in ${around}`;
  const home = join(folder, places.HOME);
  return existsSync(home) && readdirSync(home).length > 0
    ? `The ${places.HOME} folder is not empty. Rename or move it before initializing a Glopper project`
    : undefined;
}
