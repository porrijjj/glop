/** What makes each change of comments. */
import { changing } from './changing.ts';
import { comment, reply } from './comments.ts';
import { deleteComment, editComment } from './own-comment.ts';
import { answer, closeQuestion, deleteAnswer } from './questions.ts';
import { deleteReaction, react } from './reactions.ts';
import { reopen, resolve } from './resolving.ts';
import { sending } from './sending.ts';

export const ofComments = {
  comment: sending(comment),
  reply: sending(reply),
  resolve: sending(resolve),
  reopen: sending(reopen),
  editComment: changing(editComment),
  deleteComment: changing(deleteComment),
  answer: sending(answer),
  deleteAnswer: changing(deleteAnswer),
  closeQuestion: changing(closeQuestion),
  react: changing(react),
  deleteReaction: changing(deleteReaction),
};
