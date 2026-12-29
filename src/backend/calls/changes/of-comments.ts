/** What makes each change of comments. */
import type { All, Does } from '#backend/calls/does.ts';
import { changing } from './changing.ts';
import { comment, reply } from './comments.ts';
import { deleteComment, editComment } from './own-comment.ts';
import { answer, closeQuestion, deleteAnswer } from './questions.ts';
import { deleteReaction, react } from './reactions.ts';
import { reopen, resolve } from './resolving.ts';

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
  | 'closeQuestion'
  | 'react'
  | 'deleteReaction'
> = {
  comment: changing<All['comment']>(comment),
  reply: changing<All['reply']>(reply),
  resolve: changing<All['resolve']>(resolve),
  reopen: changing<All['reopen']>(reopen),
  editComment: changing<All['editComment']>(editComment),
  deleteComment: changing<All['deleteComment']>(deleteComment),
  answer: changing<All['answer']>(answer),
  deleteAnswer: changing<All['deleteAnswer']>(deleteAnswer),
  closeQuestion: changing<All['closeQuestion']>(closeQuestion),
  react: changing<All['react']>(react),
  deleteReaction: changing<All['deleteReaction']>(deleteReaction),
};
