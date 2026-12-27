/** What makes each change of comments. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { comment, reopen, reply, resolve } from './comments.ts';
import { deleteComment, editComment } from './own-comment.ts';
import { answer, clearQuestion, deleteAnswer } from './questions.ts';

export const ofComments: Pick<
  Does<'change'>,
  | 'comment'
  | 'reply'
  | 'resolve'
  | 'reopen'
  | 'editComment'
  | 'deleteComment'
  | 'answer'
  | 'deleteAnswer'
  | 'clearQuestion'
> = {
  comment: changing<All['comment']>(comment),
  reply: changing<All['reply']>(reply),
  resolve: changing<All['resolve']>(resolve),
  reopen: changing<All['reopen']>(reopen),
  editComment: changing<All['editComment']>(editComment),
  deleteComment: changing<All['deleteComment']>(deleteComment),
  answer: changing<All['answer']>(answer),
  deleteAnswer: changing<All['deleteAnswer']>(deleteAnswer),
  clearQuestion: changing<All['clearQuestion']>(clearQuestion),
};
