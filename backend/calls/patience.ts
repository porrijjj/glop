/** Waits for other programs without keeping everybody else waiting. */
import { isBusy, type Steps } from '#backend/cache/database.ts';
import { Refused } from '#backend/cache/refused.ts';
import { isGitAtWork, PATIENCE as GIT_PATIENCE } from '#backend/files/git.ts';

export { isBusy };

/** A first look at a large project can take longer. */
const PATIENCE = 10_000;
/** Between two tries while another program writes. Each try keeps everything else here waiting for a moment. */
const LONGER_PAUSE = 200;

/** Between two looks whether Git is done. */
const PAUSE = 50;

/** Another program takes in the same project, mostly for the first time. */
export class StillReading extends Refused {
  constructor() {
    super('Another glop is still reading this project, so try again in a moment');
  }
}

export const pause = (time: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, time);
  });

/** For how long it works before it lets everything else have a turn. */
const SLICE = 20;

/** Goes on with something until it is done, while everything else goes on too. `tell` hears how much of it is, and can stop it. */
export async function inTurns<Of>(steps: Steps<Of>, tell: (share: number) => void): Promise<Of> {
  while (true) {
    const end = performance.now() + SLICE;
    let step = steps.next();
    while (step.done !== true && performance.now() < end) step = steps.next();
    if (step.done === true) return step.value;
    try {
      tell(step.value);
    } catch (error) {
      steps.throw(error); // so that it takes back what it did
    }
    await new Promise(setImmediate);
  }
}

/** Tries again while another program takes in the same project. */
export async function patiently<Of>(work: () => Of | Promise<Of>): Promise<Of> {
  const end = performance.now() + PATIENCE;
  while (true) {
    try {
      return await work();
    } catch (error) {
      if (!isBusy(error)) throw error;
    }
    if (performance.now() >= end) throw new StillReading();
    await pause(LONGER_PAUSE);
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
