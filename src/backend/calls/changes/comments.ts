/** What people and agents say about a record. A comment never changes a status. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { commentsOf } from '#backend/files/now.ts';
import { threadsOf } from '#backend/rules/comments.ts';
import type { calls } from '#calls/list.ts';
import { commentedFile } from './commented.ts';
import type { Named } from './changeable.ts';
import { type Said, say } from './say.ts';

export const comment: Changes<typeof calls.comment> = (now, takes, all) =>
  say(now, takes, all, {}, ({ record }) => ({
    ...(takes.on && { file: commentedFile(now, record, takes.on) }),
  }));

export type Answers = Said & { readonly comment: string };

export const threadIn = ({ saved }: Named, id: string) =>
  threadsOf(commentsOf(saved)).find(({ comment: { id: one } }) => one === id);

/** `resolved` is what this makes of the comment, if anything. */
export const answer =
  (resolved?: boolean) =>
  (now: Before, takes: Answers, all: Change): ReturnType<typeof say> => {
    const { comment: answers } = takes;
    return say(now, takes, all, { answers, ...(resolved !== undefined && { resolved }) }, (one) => {
      const thread = threadIn(one, answers);
      if (!thread) throw new Refused(`${one.saved.text.name} has no comment ${answers}`);
      if (thread.comment.deleted) throw new Refused(`Comment ${answers} was deleted`);
      if (thread.resolved === resolved)
        throw new Refused(`Comment ${answers} is already ${resolved ? 'resolved' : 'open'}`);
      if (thread.resolved && resolved === undefined)
        throw new Refused(`Comment ${answers} is resolved. Reopen it first`);
      return {};
    });
  };

export const reply: Changes<typeof calls.reply> = answer();
