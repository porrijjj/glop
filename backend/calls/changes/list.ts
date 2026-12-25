/** What makes each change. */
import type { All, Does } from '#backend/calls/does.ts';
import { add } from './add.ts';
import { assign } from './assign.ts';
import { ofAssets } from './assets.ts';
import { changing } from './changing.ts';
import { comment, reopen, reply, resolve } from './comments.ts';
import { ofComputer } from './computer.ts';
import { move } from './move.ts';
import { set } from './set.ts';
import { ofSteps } from './steps.ts';

export const changes: Does<'change'> = {
  ...ofComputer,
  add: changing<All['add']>(add),
  set: changing<All['set']>(set),
  move: changing<All['move']>(move),
  assign: changing<All['assign']>(assign),
  ...ofAssets,
  ...ofSteps,
  comment: changing<All['comment']>(comment),
  reply: changing<All['reply']>(reply),
  resolve: changing<All['resolve']>(resolve),
  reopen: changing<All['reopen']>(reopen),
};
