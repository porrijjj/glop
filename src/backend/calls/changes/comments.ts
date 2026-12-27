/** What people and agents say about a record. A comment never changes a status. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { commentsOf } from '#backend/files/now.ts';
import { threadsOf } from '#backend/rules/comments.ts';
import type { calls } from '#calls/list.ts';
import { commentedFile } from './commented.ts';
import { type Said, say } from './say.ts';

export const comment: Changes<typeof calls.comment> = (now, takes, all) =>
  say(now, takes, all, {}, ({ record }) => ({
    ...(takes.on && { file: commentedFile(now, record, takes.on) }),
  }));

/** `resolved` is what this makes of the comment, if anything. */
const answer =
  (resolved?: boolean) =>
  (now: Before, takes: Said & { readonly comment: string }, all: Change): ReturnType<typeof say> => {
    const { comment: answers } = takes;
    return say(now, takes, all, { answers, ...(resolved !== undefined && { resolved }) }, ({ saved }) => {
      const thread = threadsOf(commentsOf(saved)).find((one) => one.comment.id === answers);
      if (!thread) throw new Refused(`${saved.text.name} has no comment ${answers}`);
      if (thread.comment.deleted) throw new Refused(`Comment ${answers} was deleted`);
      if (thread.resolved === resolved)
        throw new Refused(`Comment ${answers} is already ${resolved ? 'resolved' : 'open'}`);
      if (thread.resolved && resolved === undefined)
        throw new Refused(`Comment ${answers} is resolved. Use glopper reopen before replying`);
      return {};
    });
  };

export const reply: Changes<typeof calls.reply> = answer();
export const resolve: Changes<typeof calls.resolve> = answer(true);
export const reopen: Changes<typeof calls.reopen> = answer(false);
