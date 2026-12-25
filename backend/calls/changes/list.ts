/** What makes each change. */
import type { Does } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { add } from './add.ts';
import { assign } from './assign.ts';
import { resume } from './cancel.ts';
import { changing } from './changing.ts';
import { comment, reopen, reply, resolve } from './comments.ts';
import { move } from './move.ts';
import { set } from './set.ts';
import { you } from './you.ts';

type All = typeof calls;

export const changes: Does<'change'> = {
  you: (here, { project, name }) => here.ask(project, (now) => you(now, name, here.home)),
  add: changing<All['add']>(add),
  set: changing<All['set']>(set),
  move: changing<All['move']>(move),
  resume: changing<All['resume']>(resume),
  assign: changing<All['assign']>(assign),
  comment: changing<All['comment']>(comment),
  reply: changing<All['reply']>(reply),
  resolve: changing<All['resolve']>(resolve),
  reopen: changing<All['reopen']>(reopen),
};
