/** What makes each change. */
import type { Changes, Does } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { comment, reopen, reply, resolve } from './comments.ts';
import { you } from './you.ts';

type All = typeof calls;

const changing =
  <Of extends InProject>(changes: Changes<Of>) =>
  (here: Here, takes: Taken<Of>): Promise<Given<Of['gives']>> =>
    here.change(takes.project, (now, all) => changes(now, takes, all));

export const changes: Does<'change'> = {
  you: (here, { project, name }) => here.ask(project, (now) => you(now, name, here.home)),
  comment: changing<All['comment']>(comment),
  reply: changing<All['reply']>(reply),
  resolve: changing<All['resolve']>(resolve),
  reopen: changing<All['reopen']>(reopen),
};
