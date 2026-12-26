import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { projectAround } from './around.ts';
import * as places from './places.ts';

/** Why this folder can't become a project. */
export function whyNoProject(folder: string): string | undefined {
  if (statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true) return `There is no folder ${folder}`;
  const around = projectAround(folder);
  if (around !== undefined) return `There is a project in ${around} already`;
  const home = join(folder, places.HOME);
  return existsSync(home) && readdirSync(home).length > 0
    ? `There is something else in the folder ${places.HOME} here, which is where glop saves everything. Give it another name first`
    : undefined;
}
