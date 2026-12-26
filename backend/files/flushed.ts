/** What has to be on the disk before a change goes on. That takes seconds while other programs use the disk. */
import { closeSync, fsync, fsyncSync, openSync } from 'node:fs';
import { promisify } from 'node:util';

/** Something that stops at every file that has to be on the disk first, given as its full path. */
export type Flushing<Of> = Generator<string, Of, void>;

/** Everything else in this program stands still while it waits. */
export function atOnce<Of>(steps: Flushing<Of>): Of {
  let step = steps.next();
  while (step.done !== true)
    try {
      const open = openSync(step.value, 'r+');
      try {
        fsyncSync(open);
      } finally {
        closeSync(open);
      }
      step = steps.next();
    } catch (error) {
      step = steps.throw(error);
    }
  return step.value;
}

/** Everything else goes on while it waits, and nothing else comes between two files. */
export async function aside<Of>(steps: Flushing<Of>): Promise<Of> {
  let step = steps.next();
  while (step.done !== true)
    try {
      const open = openSync(step.value, 'r+');
      try {
        await promisify(fsync)(open);
      } finally {
        closeSync(open);
      }
      step = steps.next();
    } catch (error) {
      step = steps.throw(error);
    }
  return step.value;
}
