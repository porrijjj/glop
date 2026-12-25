/** Waits for other programs without keeping everybody else waiting. */
import { isBusy } from '#backend/cache/database.ts';
import { Refused } from '#backend/cache/refused.ts';

export { isBusy };

/** A first look at a large project can take longer. */
const PATIENCE = 10_000;
/** Between two tries while another program writes. Each try keeps everything else here waiting for a moment. */
const LONGER_PAUSE = 200;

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

/** Tries again while another program takes in the same project. */
export async function patiently<Of>(work: () => Of): Promise<Of> {
  const end = performance.now() + PATIENCE;
  while (true) {
    try {
      return work();
    } catch (error) {
      if (!isBusy(error)) throw error;
    }
    if (performance.now() >= end) throw new StillReading();
    await pause(LONGER_PAUSE);
  }
}
