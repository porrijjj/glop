/** Waits for other programs and for large files without keeping everybody else waiting. */
import { Contents } from '#backend/cache/contents.ts';
import type { Steps } from '#backend/cache/database.ts';
import { Refused } from '#backend/cache/refused.ts';
import { Fingerprints } from '#backend/files/fingerprints.ts';
import { isGitAtWork, PATIENCE as GIT_PATIENCE } from '#backend/files/git.ts';
import { Line } from '#backend/files/line.ts';
import { isBusy as isBusyNow } from '#backend/files/sqlite.ts';
import { Unread } from '#backend/files/save.ts';
import { NotSaved } from '#backend/files/write.ts';

export { isDamaged } from '#backend/files/sqlite.ts';

/** Whether another program is at the same project right now. Then nothing of this has been saved. */
export const isBusy = (error: unknown): boolean =>
  isBusyNow(error) || (error instanceof NotSaved && isBusyNow(error.cause));

/** A first look at a large project can take longer. */
const PATIENCE = 10_000;
/** Between two tries while another program writes. Each try keeps everything else here waiting for a moment. */
const LONGER_PAUSE = 200;
/** The same for whoever stands in line. Nobody can have the project until they ask again, so that is soon. */
const SHORT_PAUSE = 20;

/** Between two looks whether Git is done. */
const PAUSE = 50;

/** Another program takes in the same project, mostly for the first time. */
export class StillReading extends Refused {
  constructor() {
    super('Another Glopper process is still reading this project. Try again in a moment');
  }
}

export const pause = (time: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, time);
  });

/** A turn for everything else that is ready, such as whoever waited for the last one. */
const turn = () => new Promise(setImmediate);

/**
 * Gives what does those with the same ID one after the other, in the order they came. Each also waits until `isReady`, which
 * goes on beside those before it. One that can't get ready ends at once, and never lets the next one begin too early.
 */
export function oneAtATime() {
  const last = new Map<string, Promise<unknown>>();
  return <Of>(id: string, isReady: Promise<unknown>, work: () => Promise<Of>): Promise<Of> => {
    const before = last.get(id);
    const mine = Promise.all([isReady, before]).then(work);
    last.set(id, Promise.allSettled([before, mine]).then(turn));
    return mine;
  };
}

/** For how long it works before it lets everything else have a turn. */
const SLICE = 20;

/** Goes on with something for a moment. */
function oneTurn<Of>(steps: Steps<Of>): IteratorResult<number, Of> {
  const end = performance.now() + SLICE;
  let step = steps.next();
  while (step.done !== true && performance.now() < end) step = steps.next();
  return step;
}

interface Turns {
  /** Hears how much of it is done, and can stop it. */
  readonly tell?: ((share: number) => void) | undefined;
  /** Says when it can go on each time. Without it, that is once everything else had a turn. */
  readonly inLine?: <Of>(work: () => Of) => Promise<Of>;
}

/** Goes on with something until it is done, while everything else goes on too. */
export async function inTurns<Of>(steps: Steps<Of>, { tell, inLine }: Turns = {}): Promise<Of> {
  while (true) {
    const step = await (inLine ? inLine(() => oneTurn(steps)) : oneTurn(steps));
    if (step.done === true) return step.value;
    try {
      tell?.(step.value);
    } catch (error) {
      steps.throw(error); // so that it takes back what it did
    }
    await turn();
  }
}

/** Tries again while another program is at the same project. So `work` must not have done anything by then. */
export async function patiently<Of>(
  work: () => Of | Promise<Of>,
  patience = PATIENCE,
  time = LONGER_PAUSE,
): Promise<Of> {
  const end = performance.now() + patience;
  while (true) {
    try {
      return await work();
    } catch (error) {
      if (!isBusy(error)) throw error;
      if (performance.now() >= end) throw error instanceof NotSaved ? error : new StillReading();
    }
    await pause(time);
  }
}

/** The same for what changes the project in a folder, with a place in line for it from the first try on. */
export async function lineUp<Of>(folder: string, work: (line: Line) => Promise<Of>, patience?: number): Promise<Of> {
  const line = new Line(folder);
  try {
    return await patiently(() => work(line), patience, SHORT_PAUSE);
  } finally {
    line.leave();
  }
}

/** A file with more bytes isn't read in a moment. */
const LARGE = 1_000_000;
/** Which files a change needs can depend on what is in others. */
const TRIES = 5;

/** For whoever tried a few times, and never got a file that stayed the same. */
export const stillWritten = (): NotSaved =>
  new NotSaved('Nothing was saved because a file is still being written. Wait for it to finish and try again');

/** Reads the large files of a change before anybody has to wait for it. `save` saves nothing as long as it throws `Unread`. */
export async function onceRead<Of>(save: (fingerprints: Fingerprints) => Promise<Of>): Promise<Of> {
  const fingerprints = new Fingerprints(LARGE);
  for (let tries = 0; tries < TRIES; tries += 1)
    try {
      return await save(fingerprints);
    } catch (error) {
      if (!(error instanceof Unread)) throw error;
      await fingerprints.read();
    }
  throw stillWritten();
}

/** Looks at a project, and first reads the large files that records list. Until then everybody gets answers from what was known. */
export async function besideLarge<Of>(look: (contents: Contents) => Of | Promise<Of>): Promise<Of> {
  const contents = new Contents({ isAside: true });
  while (true) {
    try {
      return await look(contents);
    } catch (error) {
      if (!contents.isUnread) throw error;
    }
    await inTurns(contents.read());
  }
}

/** Looks at the files of a project once Git is done with them. */
export async function besideGit<Of>(folder: string, look: () => Promise<Of>): Promise<Of> {
  const end = performance.now() + GIT_PATIENCE;
  const isBusyThere = () => isGitAtWork(folder) && performance.now() < end;
  while (true) {
    while (isBusyThere()) await pause(PAUSE);
    const seen = await look();
    if (!isBusyThere()) return seen; // or it began meanwhile, so half of this can be from before
  }
}
