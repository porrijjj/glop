/** What makes each change about who works on something, and who is on the team. */
import type { All, Does } from '#backend/calls/does.ts';
import { archiveUser, restoreUser } from './archive-user.ts';
import { assign } from './assign.ts';
import { changing } from './changing.ts';

export const ofUsers: Pick<Does<'change'>, 'assign' | 'archiveUser' | 'restoreUser'> = {
  assign: changing<All['assign']>(assign),
  archiveUser: changing<All['archiveUser']>(archiveUser),
  restoreUser: changing<All['restoreUser']>(restoreUser),
};
