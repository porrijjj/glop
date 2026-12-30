/** What makes each change. */
import type { Does } from '#backend/calls/does.ts';
import { add } from './add.ts';
import { ofStaged } from './staged.ts';
import { changing } from './changing.ts';
import { ofComputer } from './computer.ts';
import { ofComments } from './of-comments.ts';
import { move } from './move.ts';
import { set } from './set.ts';
import { ofSteps } from './steps.ts';
import { ofUsers } from './users.ts';

export const changes: Does<'change'> = {
  ...ofComputer,
  add: changing(add),
  set: changing(set),
  move: changing(move),
  ...ofUsers,
  ...ofStaged,
  ...ofSteps,
  ...ofComments,
};
