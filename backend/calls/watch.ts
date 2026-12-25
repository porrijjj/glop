import type { Given, Taken } from '#calls/call.ts';
import type { watch as definition } from '#calls/watch.ts';
import { type Here, pause } from './here.ts';

/** At most five changes a second, so a page that asks again after each one keeps up. */
const PAUSE = 200;

/** None while nobody can look at the project, such as when it is gone. It may come back, and the others go on meanwhile. */
const versionOf = (here: Here, id: string): Promise<string | null> => here.version(id).catch(() => null);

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
