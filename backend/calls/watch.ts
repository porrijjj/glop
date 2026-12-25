import { Refused } from '#backend/cache/refused.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { watch as definition } from '#calls/watch.ts';
import { type Here, pause } from './here.ts';

/** At most five changes a second, so a page that asks again after each one keeps up. */
const PAUSE = 200;

/** None while the project is gone. It may come back. */
async function versionOf(here: Here, id: string): Promise<string | null> {
  try {
    return await here.version(id);
  } catch (error) {
    if (error instanceof Refused) return null;
    throw error;
  }
}

export async function* watch(
  here: Here,
  { project: only }: Taken<typeof definition>,
): AsyncGenerator<Given<(typeof definition)['gives']>> {
  const known = new Map<string, string | null>();
  while (true) {
    for (const project of only === undefined ? here.ids : [only]) {
      const version = await versionOf(here, project);
      if (known.get(project) === version) continue;
      known.set(project, version);
      yield { project, version };
    }
    await pause(PAUSE);
  }
}
