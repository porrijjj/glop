/** What makes each change about who works on something, and who is on the team. */
import { archiveUser, restoreUser } from './archive-user.ts';
import { assign } from './assign.ts';
import { changing } from './changing.ts';

export const ofUsers = {
  assign: changing(assign),
  archiveUser: changing(archiveUser),
  restoreUser: changing(restoreUser),
};
