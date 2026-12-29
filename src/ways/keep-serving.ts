/** Keeps the one server of this computer running for every project that somebody opens. */
import { isProject, keepLog, knownOn, type Serving, servingElsewhere, servingOn } from '#backend/calls/at-home.ts';
import { Here } from '#backend/calls/here.ts';
import { THREAD } from '#backend/calls/looking-program.ts';
import { fileFor } from './files.ts';
import { website } from './outside.ts';
import type { Page } from './page.ts';
import { fresh } from './proof.ts';
import { serve } from './server.ts';
import { tell } from './tell.ts';
import type { Does } from './told.ts';

const MINUTE = 60_000;
/** For how long it goes on after the last page was closed. */
const REST = 10 * MINUTE;
/** For how long it goes on after the app was closed, when nobody else uses it. It holds the folder of the app until then. */
const MOMENT = 5000;

interface Options {
  /** The folder of whoever uses this computer. */
  readonly home: string;
  readonly finds: ConstructorParameters<typeof Here>[1];
  readonly page: Page;
  /** Where it gets libraries and extensions. */
  readonly outside?: typeof website;
  /** Another time to go on after the last page was closed. */
  readonly rest?: number;
}

/** Whether another program has the port, or the system keeps it for itself. */
const isTaken = (error: unknown) =>
  error instanceof Error && 'code' in error && ['EADDRINUSE', 'EACCES'].includes(String(error.code));

/** Resolves once no page was open for that long. */
function abandoned(isWatched: () => boolean, rest: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  let last = performance.now();
  const often = setInterval(
    () => {
      if (isWatched()) last = performance.now();
      else if (performance.now() - last >= rest) {
        clearInterval(often);
        resolve();
      }
    },
    Math.min(rest, MINUTE) / 10,
  ).unref();
  return promise;
}

/**
 * Starts it where a page would look for it, or somewhere else when another program is there. None when a Glopper is.
 */
async function started(here: Here, home: string, options: Omit<Parameters<typeof serve>[1], keyof Serving>) {
  for (let at = servingOn(home); ;)
    try {
      return await serve(here, { ...options, ...at });
    } catch (error) {
      if (!isTaken(error)) throw error;
      if (await tell(at, 'open')) return null;
      at = servingElsewhere(home, at);
    }
}

/**
 * Those who want to hear that somebody ends this Glopper. Whoever hears nothing knows that it stopped in another way.
 */
class Waiters {
  readonly #told = Promise.withResolvers<void>();
  /** Each resolves once one of them has heard it. */
  readonly #all = new Set<Promise<void>>();

  async add(isSaid: Promise<void>): Promise<Record<string, never>> {
    this.#all.add(isSaid);
    await this.#told.promise;
    return {};
  }

  tell(): Promise<unknown> {
    this.#told.resolve();
    return Promise.all(this.#all);
  }
}

/** Gives none when another one runs already. `over` resolves once it has ended. */
export async function keepServing({ home, finds, page, outside = website, rest = REST }: Options) {
  keepLog();
  const here = new Here(knownOn(home).saved, finds, home, { isThorough: true, thread: THREAD, outside });
  const { promise: ended, resolve: end } = Promise.withResolvers<void>();
  const waiters = new Waiters();
  let leaving: NodeJS.Timeout | undefined;
  const does: Does = {
    open: async ({ folder, at = '' }, glopper) => {
      clearTimeout(leaving);
      if (folder === undefined) return { address: glopper.open() };
      if (!isProject(folder)) return { refused: `No Glopper project found in ${folder}` };
      return { address: glopper.open(`/?project=${encodeURIComponent(await here.remember(folder))}${at}`) };
    },
    find: async ({ at = '' }) => ({ file: await fileFor(here, at) }),
    known: async ({ folder = '' }) => ({ known: await here.known(folder) }),
    choose: ({ folder }) => {
      if (folder === undefined) return {};
      const id = fresh();
      here.choose({ id, folder });
      return { id };
    },
    leave: (_, { isUsed }) => {
      clearTimeout(leaving);
      // The one that we work with never ends by itself
      if (rest !== Infinity)
        leaving = setTimeout(() => {
          if (!isUsed()) end();
        }, MOMENT);
      return {};
    },
    wait: (_, _glopper, isSaid) => waiters.add(isSaid),
    end: (_, { server }, isSaid) => {
      server.close(); // so that whoever comes next can have the port at once
      void Promise.all([isSaid, waiters.tell()]).then(() => end());
      return {};
    },
  };
  const glopper = await started(here, home, { page, does });
  if (!glopper) {
    here.close();
    return null;
  }
  const stop = async () => {
    await Promise.race([ended, abandoned(glopper.isWatched, rest)]);
    clearTimeout(leaving);
    glopper.end();
    here.close();
  };
  return { ...glopper, over: stop() };
}
