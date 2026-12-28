/** The one list of what Glopper can do. Every way in is made from it and adds nothing. */
import { choices } from './choices.ts';
import {
  answer,
  closeQuestion,
  comment,
  deleteAnswer,
  deleteComment,
  deleteReaction,
  drafts,
  editComment,
  keepDraft,
  react,
  reopen,
  reply,
  resolve,
} from './comments.ts';
import { ofComputer } from './computer.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import { addPart, plan, removePart, setPart, unplan } from './parts.ts';
import { project, tools, validation } from './project.ts';
import { add, assign, fork, move, newId, resume, set } from './records.ts';
import { show } from './show.ts';
import { handIn, live, result, review } from './steps.ts';

export const calls = {
  ...ofComputer,
  project,
  tools,
  validation,
  find,
  choices,
  show,
  file,
  add,
  set,
  move,
  resume,
  assign,
  fork,
  newId,
  addPart,
  setPart,
  removePart,
  plan,
  unplan,
  live,
  handIn,
  result,
  review,
  comment,
  reply,
  resolve,
  reopen,
  editComment,
  deleteComment,
  answer,
  deleteAnswer,
  closeQuestion,
  react,
  deleteReaction,
  drafts,
  keepDraft,
};
