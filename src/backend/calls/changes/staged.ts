/** What makes each change that is only for a record with stages itself. */
import { resume } from './cancel.ts';
import { changing } from './changing.ts';
import { fork } from './fork.ts';
import { newId } from './new-id.ts';

export const ofStaged = {
  resume: changing(resume),
  fork: changing(fork),
  newId: changing(newId),
};
