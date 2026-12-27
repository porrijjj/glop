/** Finds the question that somebody means, with the comment it stands under and how far it is. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, Changes } from '#backend/calls/does.ts';
import { commentsOf } from '#backend/files/now.ts';
import { questionsIn, threadsOf } from '#backend/rules/comments.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { shownComment } from './shown-comment.ts';
import { signedBy } from './signed.ts';

export type Takes = Parameters<Changes<typeof calls.deleteAnswer>>[1];

export function asked(now: Before, takes: Takes) {
  const { comment: id, name } = takes;
  const { record, saved } = changeable(now, name);
  const comments = commentsOf(saved);
  const one = comments.find((comment) => comment.id === id);
  if (!one) throw new Refused(`${saved.text.name} has no comment ${id}`);
  if (one.deleted) throw new Refused(`Comment ${id} was deleted`);
  const question = questionsIn(comments, new Set(now.setup.team.map((user) => user.id))).get(id);
  if (!one.question || !question) throw new Refused(`Comment ${id} does not ask a question`);
  const thread = one.answers ?? id;
  const { comment: first = one, resolved = false } =
    threadsOf(comments).find(({ comment }) => comment.id === thread) ?? {};
  return {
    saved,
    one,
    question,
    options: one.question.options,
    other: one.question.other,
    first,
    resolved,
    thread,
    event: { who: signedBy(now, takes), comment: id },
    shown: shownComment(record.id, thread),
  };
}
