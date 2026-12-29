/** How a command spares itself a look at every file: the Glopper that has the project open hears of each change. */
import { servedOn, VERSION } from '#backend/calls/at-home.ts';
import { hereWith } from '#backend/calls/around.ts';
import { tell } from './tell.ts';

/** It mostly takes a few milliseconds. One that is busy for longer, or hangs, never keeps a command waiting. */
const PATIENCE = 2000;

type Rest = Parameters<typeof hereWith>;

/** The project that a command is about, or none. Another version can keep a cache in another way, so it isn't asked. */
export const hereFor = (project: Rest[0], finds: Rest[1], home: string): ReturnType<typeof hereWith> =>
  hereWith(project, finds, home, async (folder) => {
    const at = await servedOn(home).catch(() => null); // it can also do without
    const answer = at && (await tell(at, 'known', { folder }, PATIENCE));
    return answer?.version === VERSION ? answer.known : undefined;
  });
