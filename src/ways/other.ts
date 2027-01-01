/** How a command spares itself a look at every file: the Glopper that has the project open hears of each change. */
import { type Serving, servedOn, VERSION } from '#backend/calls/at-home.ts';
import { hereWith } from '#backend/calls/around.ts';
import type { Terminal } from './command/terminal.ts';
import { tell } from './tell.ts';

/** An answer mostly takes a few milliseconds. After this long somebody makes sure that the other one goes on, and again each time. */
const OFTEN = 1000;
/** One that hangs for longer never keeps a command waiting. */
const PATIENCE = 2000;

type Rest = Parameters<typeof hereWith>;
type From = Pick<Terminal, 'home' | 'tell' | 'get' | 'run'>;

/**
 * What another Glopper knows, also when it has to look at everything first, since a look beside that would only make both
 * slower. None once it ends or gives no sign any more. Another version can keep a cache in another way, so it isn't believed.
 */
async function knownTo(at: Serving, folder: string, say: From['tell']) {
  const left = new AbortController();
  let isSaid = false;
  const makeSure = async () => {
    const sign = await tell(at, 'find', {}, PATIENCE);
    if (sign?.version !== VERSION) left.abort();
    else if (!isSaid && !left.signal.aborted) {
      isSaid = true;
      say('Another Glopper process is reading this project; waiting for it to finish');
    }
  };
  const often = setInterval(() => void makeSure(), OFTEN);
  try {
    const answer = await tell(at, 'known', { folder }, Infinity, left.signal);
    return answer?.version === VERSION ? answer.known : undefined;
  } finally {
    clearInterval(often);
    left.abort();
  }
}

/** The project that a command is about, or none. */
export const hereFor = (
  project: Rest[0],
  finds: Rest[1],
  { home, tell: say, get, run }: From,
): ReturnType<typeof hereWith> =>
  hereWith(project, finds, home, { get, run }, async (folder) => {
    const at = await servedOn(home).catch(() => null); // it can also do without
    return at ? knownTo(at, folder, say) : undefined;
  });
