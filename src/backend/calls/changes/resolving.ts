/** Resolves a comment, or opens it again. */
import type { Before, Changes } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { hasComments } from '#backend/rules/comments.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { answer, type Answers, threadIn } from './comments.ts';
import { settledComment, shownComment } from './shown-comment.ts';
import { signedBy } from './signed.ts';

/** Words need the comment to change, or nobody would see what they are about. Without any, one that is so already stays so. */
const settle = (resolved: boolean) => (now: Before, takes: Answers, all: Change) => {
  const one = changeable(now, takes.name, hasComments);
  const isSo = takes.text === undefined && threadIn(one, takes.comment)?.resolved === resolved;
  if (isSo) signedBy(now, takes);
  return settledComment(isSo ? shownComment(one.record.id, takes.comment) : answer(resolved)(now, takes, all), all);
};

export const resolve: Changes<typeof calls.resolve> = settle(true);
export const reopen: Changes<typeof calls.reopen> = settle(false);
