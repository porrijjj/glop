/** What makes each change that is only for a record with stages itself. */
import { resume } from './cancel.ts';
import { changing } from './changing.ts';
import { newId } from './new-id.ts';

export const ofStaged = {
  resume: changing(resume),
  newId: changing(newId),
};
