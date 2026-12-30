/** Moves a file or a folder to its place as a whole. */
import { renameSync } from 'node:fs';

const TRIES = 20;
const PAUSE = 50;

/**
 * Moves something to a place, and takes that of a file which is there. It asks right before each try whether it still may,
 * since whoever keeps it waiting can be writing there. Says whether it did.
 */
export function moveTo(from: string, to: string, isFree = () => true): boolean {
  for (let attempt = 1; ; attempt += 1)
    try {
      if (!isFree()) return false;
      renameSync(from, to);
      return true;
    } catch (error) {
      if (attempt === TRIES) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, PAUSE); // Windows refuses while someone has it open
    }
}
