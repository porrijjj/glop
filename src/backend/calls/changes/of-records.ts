/** What makes each change of any record itself. */
import { add } from './add.ts';
import { changing } from './changing.ts';
import { move } from './move.ts';
import { set } from './set.ts';
import { whoAdds } from './who-adds.ts';

export const ofRecords = {
  add: changing(add, { signs: whoAdds }),
  set: changing(set),
  move: changing(move),
};
