/**
 * Where tests and tries can make up projects. Glopper takes any folder inside a project as part of that, and one in a worktree
 * as part of the main copy, so what is made up in there would end up in the real project.
 */
import { tmpdir } from 'node:os';
import { projectAround } from './around.ts';

/** Why nothing can be made up in this folder. */
export function whyNotIn(folder: string): string | undefined {
  const real = projectAround(folder);
  return real === undefined
    ? undefined
    : `Nothing was started, because the temporary folder ${folder} belongs to the Glopper project in ${real}. Set TEMP (TMPDIR outside Windows) to a folder outside it`;
}

/** Vitest runs this once, before any test. */
export default function refuse(): void {
  const why = whyNotIn(tmpdir());
  if (why !== undefined) throw new Error(why);
}
