/** What makes each change that is only for a record with stages itself. */
import type { All, Does } from '#backend/calls/does.ts';
import { resume } from './cancel.ts';
import { changing } from './changing.ts';
import { fork } from './fork.ts';
import { newId } from './new-id.ts';

export const ofStaged: Pick<Does<'change'>, 'resume' | 'fork' | 'newId'> = {
  resume: changing<All['resume']>(resume),
  fork: changing<All['fork']>(fork),
  newId: changing<All['newId']>(newId),
};
