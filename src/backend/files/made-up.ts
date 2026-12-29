/**
 * Where tests and tries can make up projects. Glopper takes any folder inside a project as part of that, and one in a worktree
 * as part of the main copy, so what is made up in there would end up in the real project.
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectAround } from './around.ts';

/** Why nothing can be made up in this folder. */
export function whyNotIn(folder: string): string | undefined {
  const real = projectAround(folder);
  return real === undefined
    ? undefined
    : `Nothing was started, because the temporary folder ${folder} belongs to the Glopper project in ${real}. Set TEMP (TMPDIR outside Windows) to a folder outside it`;
}

const RUN = /^tests-of-glopper-(\d+)$/u;

function isRunning(id: number): boolean {
  try {
    return process.kill(id, 0);
  } catch {
    return false;
  }
}

/** What cannot be deleted yet, since something in it still runs, is left for the next time. */
function clear(folder: string, maxRetries = 0): void {
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries, retryDelay: 100 });
  } catch {}
}

/**
 * Vitest runs this once, before any test. Everything the tests make up is in one folder, which goes with them. One that was
 * stopped leaves its own to the next.
 */
export default function begin(): () => void {
  const around = tmpdir();
  const why = whyNotIn(around);
  if (why !== undefined) throw new Error(why);
  for (const name of readdirSync(around)) {
    const [, id] = RUN.exec(name) ?? [];
    if (id !== undefined && !isRunning(Number(id))) clear(join(around, name));
  }
  const folder = join(around, `tests-of-glopper-${process.pid}`);
  mkdirSync(folder, { recursive: true });
  for (const name of ['TEMP', 'TMP', 'TMPDIR']) process.env[name] = folder;
  return () => {
    clear(folder, 10); // what was just ended lets go of it a little later
  };
}
