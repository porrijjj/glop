/** What makes each change of comments. */
import { changing } from './changing.ts';
import { comment, reply } from './comments.ts';
import { deleteComment, editComment } from './own-comment.ts';
import { answer, closeQuestion, deleteAnswer } from './questions.ts';
import { deleteReaction, react } from './reactions.ts';
import { reopen, resolve } from './resolving.ts';

export const ofComments = {
  comment: changing(comment),
  reply: changing(reply),
  resolve: changing(resolve),
  reopen: changing(reopen),
  editComment: changing(editComment),
  deleteComment: changing(deleteComment),
  answer: changing(answer),
  deleteAnswer: changing(deleteAnswer),
  closeQuestion: changing(closeQuestion),
  react: changing(react),
  deleteReaction: changing(deleteReaction),
};
