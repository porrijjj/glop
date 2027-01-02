/** Keeps the one server of this computer running for every project that somebody opens. */
import {
  foundIn,
  isProject,
  keepLog,
  knownOn,
  type Serving,
  servingElsewhere,
  servingOn,
  takeSkills,
} from '#backend/calls/at-home.ts';
import { Here } from '#backend/calls/here.ts';
import { THREAD } from '#backend/calls/looking-program.ts';
import { fileFor, toStart } from './files.ts';
import { website } from './outside.ts';
import type { Page } from './page.ts';
import { fresh } from './proof.ts';
import { serve } from './server.ts';
import { tell } from './tell.ts';
import type { Does } from './told.ts';

const MINUTE = 60_000;
/** For how long it goes on after the last page was closed. */
const REST = 10 * MINUTE;
/**
 * For how long it goes on after the app was closed, when nobody else uses it, and as often again while something isn't saved
 * yet. It holds the folder of the app until then.
 */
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

/** Resolves once nobody used it for that long. */
function abandoned(isUsed: () => boolean, rest: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  let last = performance.now();
  const often = setInterval(
    () => {
      if (isUsed()) last = performance.now();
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
  for (let at = await servingOn(home); ;)
    try {
      return await serve(here, { ...options, ...at });
    } catch (error) {
      if (!isTaken(error)) throw error;
      if (await tell(at, 'open')) return null;
      at = await servingElsewhere(home, at);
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

/** What ends it soon after the app was closed, once everything is saved, unless somebody else uses it then. */
function leaving({ unsaved }: Here, end: () => void) {
  let often: NodeJS.Timeout | undefined;
  const stay = () => {
    clearInterval(often);
  };
  const leave = (isUsed: () => boolean) => {
    stay();
    often = setInterval(() => {
      if (unsaved.isAny) return;
      stay();
      if (!isUsed()) end();
    }, MOMENT);
  };
  return { leave, stay };
}

/** The projects that somebody can open now, the one that was open last first. */
const thereIn = (here: Here) => here.ids.filter((id) => foundIn(here.folder(id)) === 'there');

/**
 * The address for whoever was at this one before, or none when there is no project. It can only lead to one that somebody opened
 * on this computer already. In one that is gone nobody can go on, so then it is only the last one.
 */
function lastAt(here: Here, at: string): Promise<string> | undefined {
  const { searchParams, hash = '' } = URL.parse(at, 'http://localhost') ?? {};
  const all = thereIn(here);
  const was = all.find((id) => id === searchParams?.get('project'));
  const id = was ?? all[0];
  return id === undefined ? undefined : addressOf(here, here.folder(id), was === undefined ? '' : hash);
}

const addressOf = async (here: Here, folder: string, at: string) =>
  `/?project=${encodeURIComponent(await here.remember(folder))}${at}`;

/** Gives none when another one runs already. `over` resolves once it has ended. */
export async function keepServing({ home, finds, page, outside = website, rest = REST }: Options) {
  keepLog();
  const here = new Here(knownOn(home).saved, finds, home, { isThorough: true, thread: THREAD, outside });
  const { promise: ended, resolve: end } = Promise.withResolvers<void>();
  const waiters = new Waiters();
  const { leave, stay } = leaving(here, end);
  const does: Does = {
    open: async ({ folder, at = '' }, glopper) => {
      stay();
      if (folder === undefined) return { address: glopper.open(await lastAt(here, at)) };
      if (!isProject(folder)) return { refused: `No Glopper project found in ${folder}` };
      return { address: glopper.open(await addressOf(here, folder, at)) };
    },
    find: async ({ at = '' }) => ({ file: await fileFor(here, at) }),
    startable: ({ at = '', program }) => toStart(here, at, program),
    known: async ({ folder = '' }) => ({ known: await here.known(folder) }),
    choose: ({ folder }) => {
      if (folder === undefined) return { folder: thereIn(here).map((id) => here.folder(id))[0] };
      const id = fresh();
      here.choose({ id, folder });
      return { id };
    },
    leave: (_, { isUsed }) => {
      // The one that we work with never ends by itself
      if (rest !== Infinity) leave(isUsed);
      return {};
    },
    wait: (_, _glopper, isSaid) => waiters.add(isSaid),
    end: async (_, { server }, isSaid) => {
      await here.unsaved.over();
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
  takeSkills(home); // here, since this starts once after each update
  const stop = async () => {
    await Promise.race([ended, abandoned(() => glopper.isWatched() || here.unsaved.isAny, rest)]);
    stay();
    glopper.end();
    here.close();
  };
  return { ...glopper, over: stop() };
}
